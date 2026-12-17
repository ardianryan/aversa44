#!/usr/bin/env node
/**
 * CLI batch face indexer for AVERSA 44 Gallery.
 * Supports pre-computed `faces_index.json` (skips has_face=false without downloading,
 * crops each face with 25% padding using bbox_px, resizes crop to 320px maxEdge,
 * and frees the source image immediately to keep memory minimal).
 *
 * Usage:
 *   node scripts/index-gallery-faces.mjs \
 *     --base=http://127.0.0.1:14400 \
 *     --user=admin --pass=YOUR_PASS \
 *     --index="/Volumes/MediaSmage/DIES NATALIS/faces_index.json"
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const out = {};
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 2) {
        out[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        out[arg.slice(2)] = 'true';
      }
    }
  }
  return out;
}

const args = parseArgs(process.argv);
const BASE_URL = (args.base || process.env.GALLERY_INDEX_BASE || 'http://127.0.0.1:4400').replace(/\/+$/, '');
const USERNAME = args.user || process.env.GALLERY_INDEX_USER || 'admin';
const PASSWORD = args.pass || process.env.GALLERY_INDEX_PASS || '';
const INDEX_PATH = args.index || process.env.GALLERY_FACES_INDEX || '';
const MAX_EDGE = Math.max(480, Math.min(1600, Number(args.maxEdge || 1280)));
const CROP_MAX_EDGE = Math.max(224, Math.min(512, Number(args.cropEdge || 320)));
const CROP_PAD = Number(args.cropPad || 0.45);
const CONCURRENCY = Math.max(1, Math.min(8, Number(args.concurrency || 4)));

if (!PASSWORD) {
  console.error('Missing password. Pass --pass=... or set GALLERY_INDEX_PASS.');
  process.exit(1);
}

let indexMap = null;
if (INDEX_PATH) {
  const raw = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  const photos = Array.isArray(raw?.photos) ? raw.photos : [];
  indexMap = new Map();
  for (const entry of photos) {
    if (entry?.r2_key) indexMap.set(entry.r2_key, entry);
  }
  console.log(`[face-index] Loaded faces_index.json (${indexMap.size} entries) from ${INDEX_PATH}`);
}

// Shim browser globals so @vladmandic/face-api/dist/face-api.esm.js loads in Node without native tfjs-node
const origFetch = globalThis.fetch;
const modelsDir = path.resolve(process.cwd(), 'public/models/face-api');
globalThis.fetch = async (url, init) => {
  if (typeof url === 'string' && url.startsWith('/models/face-api/')) {
    const filePath = path.join(modelsDir, url.replace('/models/face-api/', ''));
    const buf = fs.readFileSync(filePath);
    return new Response(buf, { status: 200 });
  }
  return origFetch(url, init);
};
globalThis.window = globalThis;
globalThis.document = { createElement: () => ({ getContext: () => null }) };

const faceapi = await import('../node_modules/@vladmandic/face-api/dist/face-api.esm.js');
await faceapi.tf.setBackend('cpu');
await faceapi.tf.ready();
await faceapi.nets.tinyFaceDetector.loadFromUri('/models/face-api');
await faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models/face-api');
await faceapi.nets.faceRecognitionNet.loadFromUri('/models/face-api');

console.log(`[face-index] Models ready (backend=${faceapi.tf.getBackend()}, concurrency=${CONCURRENCY})`);

/**
 * Decodes image buffer (with EXIF orientation applied) and crops either:
 * - all pre-detected faces from bbox_px with 25% padding (resized to CROP_MAX_EDGE), or
 * - the full image resized to MAX_EDGE if no bbox list is provided.
 * Source image is closed immediately after cropping.
 */
async function decodeCropsToRgb(imgBuf, faces) {
  const tmpFile = path.join(
    os.tmpdir(),
    `aversa-face-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.img`,
  );
  fs.writeFileSync(tmpFile, imgBuf);
  try {
    const pyScript = `
from PIL import Image, ImageOps
import json, sys, struct

im = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGB")
W, H = im.size
faces = json.loads(sys.argv[2])
crop_edge = int(sys.argv[3])
pad_ratio = float(sys.argv[4])
full_edge = int(sys.argv[5])

crops = []
if faces:
    for f in faces:
        bx, by, bw, bh = f.get("bbox_px", [0, 0, 0, 0])
        if bw <= 0 or bh <= 0:
            continue
        px = int(bw * pad_ratio)
        py = int(bh * pad_ratio)
        x1 = max(0, int(bx) - px)
        y1 = max(0, int(by) - py)
        x2 = min(W, int(bx + bw) + px)
        y2 = min(H, int(by + bh) + py)
        if x2 <= x1 or y2 <= y1:
            continue
        c = im.crop((x1, y1, x2, y2))
        c.thumbnail((crop_edge, crop_edge))
        crops.append((c.width, c.height, c.tobytes()))
else:
    im.thumbnail((full_edge, full_edge))
    crops.append((im.width, im.height, im.tobytes()))

im.close()
out = sys.stdout.buffer
out.write(struct.pack("<I", len(crops)))
for w, h, raw in crops:
    out.write(struct.pack("<III", w, h, len(raw)))
    out.write(raw)
`;
    const { stdout } = await execFileAsync(
      'python3',
      ['-c', pyScript, tmpFile, JSON.stringify(faces || []), String(CROP_MAX_EDGE), String(CROP_PAD), String(MAX_EDGE)],
      { encoding: 'buffer', maxBuffer: 48 * 1024 * 1024 },
    );

    const count = stdout.readUInt32LE(0);
    let offset = 4;
    const result = [];
    for (let i = 0; i < count; i++) {
      const w = stdout.readUInt32LE(offset);
      const h = stdout.readUInt32LE(offset + 4);
      const len = stdout.readUInt32LE(offset + 8);
      offset += 12;
      const rgb = new Uint8Array(stdout.subarray(offset, offset + len));
      offset += len;
      result.push({ w, h, rgb });
    }
    return result;
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
}

async function login() {
  const res = await origFetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Login failed (${res.status}): ${data.error || 'Unknown error'}`);
  }
  const setCookie = res.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  if (!cookie) throw new Error('No session cookie returned from login');
  return cookie;
}

const cookie = await login();
console.log(`[face-index] Logged in as ${USERNAME} on ${BASE_URL}`);

let totalProcessed = 0;
let totalSkippedNoFace = 0;
let totalFaces = 0;
let totalErrors = 0;
const startTime = Date.now();

async function saveDescriptors(photoId, descriptors) {
  const saveRes = await origFetch(`${BASE_URL}/api/admin/gallery/face-descriptors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ photoId, descriptors }),
  });
  if (!saveRes.ok) {
    const errText = await saveRes.text();
    throw new Error(`Save failed (${saveRes.status}): ${errText}`);
  }
}

async function processPhoto(item) {
  const pre = indexMap ? indexMap.get(item.s3_key) : null;

  if (pre && pre.has_face === false) {
    await saveDescriptors(item.id, []);
    totalProcessed++;
    totalSkippedNoFace++;
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`[${totalProcessed}] #${item.id} ${item.filename} -> skipped (has_face=false, ${elapsed}s)`);
    return;
  }

  const imgRes = await origFetch(`${BASE_URL}${item.proxyUrl}`, {
    headers: { Cookie: cookie },
    signal: AbortSignal.timeout(30000),
  });
  if (!imgRes.ok) {
    throw new Error(`HTTP ${imgRes.status} fetching ${item.proxyUrl}`);
  }
  const arrBuf = await imgRes.arrayBuffer();
  const preFaces = pre?.faces || [];
  const crops = await decodeCropsToRgb(Buffer.from(arrBuf), preFaces);

  const descriptors = [];
  if (preFaces.length > 0) {
    const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.2 });
    for (let idx = 0; idx < crops.length; idx++) {
      const crop = crops[idx];
      const pf = preFaces[idx];
      const box = pf?.bbox_px
        ? { x: pf.bbox_px[0], y: pf.bbox_px[1], width: pf.bbox_px[2], height: pf.bbox_px[3] }
        : undefined;
      const tensor = faceapi.tf.tensor3d(crop.rgb, [crop.h, crop.w, 3], 'int32');
      try {
        const det = await faceapi
          .detectSingleFace(tensor, opts)
          .withFaceLandmarks(true)
          .withFaceDescriptor();
        if (det?.descriptor) {
          descriptors.push({ descriptor: Array.from(det.descriptor), ...(box ? { box } : {}) });
        }
      } finally {
        tensor.dispose();
      }
    }
  } else {
    const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 });
    for (const crop of crops) {
      const tensor = faceapi.tf.tensor3d(crop.rgb, [crop.h, crop.w, 3], 'int32');
      try {
        const dets = await faceapi
          .detectAllFaces(tensor, opts)
          .withFaceLandmarks(true)
          .withFaceDescriptors();
        for (const d of dets) {
          const b = d.detection?.box;
          descriptors.push({
            descriptor: Array.from(d.descriptor),
            ...(b ? { box: { x: b.x, y: b.y, width: b.width, height: b.height } } : {}),
          });
        }
      } finally {
        tensor.dispose();
      }
    }
  }

  await saveDescriptors(item.id, descriptors);
  totalProcessed++;
  totalFaces += descriptors.length;
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `[${totalProcessed}] #${item.id} ${item.filename} (pre=${preFaces.length}) -> ${descriptors.length} embeddings (${elapsed}s)`,
  );
}

while (true) {
  const listRes = await origFetch(`${BASE_URL}/api/admin/gallery/unindexed-photos`, {
    headers: { Cookie: cookie },
  });
  const listJson = await listRes.json();
  const batch = listJson.photos || [];
  if (!listRes.ok || !listJson.success || batch.length === 0) {
    break;
  }

  for (let i = 0; i < batch.length; i += CONCURRENCY) {
    const chunk = batch.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (item) => {
        try {
          await processPhoto(item);
        } catch (err) {
          totalErrors++;
          console.error(`[ERR] #${item.id} ${item.filename}:`, err?.message || err);
          try {
            await saveDescriptors(item.id, []);
          } catch {}
        }
      }),
    );
  }
}

console.log(
  `[face-index] DONE! Processed=${totalProcessed}, SkippedNoFace=${totalSkippedNoFace}, TotalEmbeddings=${totalFaces}, Errors=${totalErrors}`,
);
