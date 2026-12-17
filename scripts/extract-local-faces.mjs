#!/usr/bin/env node
/**
 * Parallel local face-embedding extractor for AVERSA 44 Gallery.
 * Reads pre-detected `faces_index.json` + local JPGs under `--localRoot`,
 * crops each face with 45% padding using a persistent Python PIL worker,
 * extracts 128-d @vladmandic/face-api descriptors across N worker threads,
 * and saves the full mapping to `--out` JSON for instant DB bulk import.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);

if (isMainThread) {
  function parseArgs(argv) {
    const out = {};
    for (const arg of argv.slice(2)) {
      if (arg.startsWith('--')) {
        const eq = arg.indexOf('=');
        if (eq > 2) out[arg.slice(2, eq)] = arg.slice(eq + 1);
        else out[arg.slice(2)] = 'true';
      }
    }
    return out;
  }

  const args = parseArgs(process.argv);
  const INDEX_PATH = args.index || '/Volumes/MediaSmage/DIES NATALIS/faces_index.json';
  const LOCAL_ROOT = args.localRoot || '/Volumes/MediaSmage/DIES NATALIS/bagus/Foto';
  const OUT_PATH = args.out || '/Volumes/MediaSmage/DIES NATALIS/face_embeddings_128d.json';
  const WORKERS = Math.max(1, Math.min(8, Number(args.workers || 6)));

  const raw = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  const allPhotos = Array.isArray(raw?.photos) ? raw.photos : [];
  const withFace = allPhotos.filter((p) => p.has_face);
  const noFace = allPhotos.filter((p) => !p.has_face);

  console.log(
    `[extract-local] Total=${allPhotos.length}, WithFace=${withFace.length}, NoFace=${noFace.length}, Workers=${WORKERS}`,
  );

  const results = noFace.map((p) => ({ r2_key: p.r2_key, descriptors: [] }));
  let nextIdx = 0;
  let doneFaces = 0;
  let totalEmbeddings = 0;
  const t0 = Date.now();

  await new Promise((resolve, reject) => {
    let activeWorkers = WORKERS;
    for (let w = 0; w < WORKERS; w++) {
      const worker = new Worker(__filename, {
        workerData: { localRoot: LOCAL_ROOT, modelsDir: path.resolve(process.cwd(), 'public/models/face-api') },
      });

      const sendNext = () => {
        if (nextIdx >= withFace.length) {
          worker.postMessage({ type: 'stop' });
          return;
        }
        const item = withFace[nextIdx++];
        worker.postMessage({ type: 'job', item });
      };

      worker.on('message', (msg) => {
        if (msg.type === 'ready') {
          sendNext();
        } else if (msg.type === 'done') {
          results.push({ r2_key: msg.r2_key, descriptors: msg.descriptors });
          doneFaces++;
          totalEmbeddings += msg.descriptors.length;
          if (doneFaces % 50 === 0 || doneFaces === withFace.length) {
            const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
            console.log(
              `[extract-local] ${doneFaces}/${withFace.length} face photos done | embeddings=${totalEmbeddings} | ${elapsed}s`,
            );
          }
          sendNext();
        } else if (msg.type === 'error') {
          console.error(`[extract-local] ERR ${msg.r2_key}: ${msg.error}`);
          results.push({ r2_key: msg.r2_key, descriptors: [] });
          doneFaces++;
          sendNext();
        }
      });

      worker.on('error', reject);
      worker.on('exit', () => {
        activeWorkers--;
        if (activeWorkers === 0) resolve();
      });
    }
  });

  fs.writeFileSync(
    OUT_PATH,
    JSON.stringify({
      generated_at: new Date().toISOString(),
      total_photos: results.length,
      total_embeddings: totalEmbeddings,
      items: results,
    }),
  );
  console.log(`[extract-local] SAVED ${OUT_PATH} (${results.length} photos, ${totalEmbeddings} embeddings)`);
} else {
  const { localRoot, modelsDir } = workerData;

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (typeof url === 'string' && url.startsWith('/models/face-api/')) {
      return new Response(fs.readFileSync(path.join(modelsDir, url.replace('/models/face-api/', ''))), {
        status: 200,
      });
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

  const pyCode = `
from PIL import Image, ImageOps
import json, sys, struct

out = sys.stdout.buffer
for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    req = json.loads(line)
    if req.get("stop"):
        break
    try:
        im = ImageOps.exif_transpose(Image.open(req["path"])).convert("RGB")
        W, H = im.size
        crops = []
        for f in req.get("faces", []):
            bx, by, bw, bh = f.get("bbox_px", [0, 0, 0, 0])
            if bw <= 0 or bh <= 0:
                continue
            px, py = int(bw * 0.45), int(bh * 0.45)
            x1, y1 = max(0, int(bx) - px), max(0, int(by) - py)
            x2, y2 = min(W, int(bx + bw) + px), min(H, int(by + bh) + py)
            if x2 <= x1 or y2 <= y1:
                continue
            c = im.crop((x1, y1, x2, y2))
            c.thumbnail((320, 320))
            crops.append((c.width, c.height, c.tobytes()))
        im.close()
        out.write(struct.pack("<I", len(crops)))
        for w, h, raw in crops:
            out.write(struct.pack("<III", w, h, len(raw)))
            out.write(raw)
        out.flush()
    except Exception:
        out.write(struct.pack("<I", 0))
        out.flush()
`;

  const pyProc = spawn('python3', ['-u', '-c', pyCode], { stdio: ['pipe', 'pipe', 'inherit'] });

  let buf = Buffer.alloc(0);
  let waitingResolve = null;

  const tryParsePacket = () => {
    if (!waitingResolve || buf.length < 4) return;
    const count = buf.readUInt32LE(0);
    let off = 4;
    const crops = [];
    for (let i = 0; i < count; i++) {
      if (buf.length < off + 12) return;
      const w = buf.readUInt32LE(off);
      const h = buf.readUInt32LE(off + 4);
      const len = buf.readUInt32LE(off + 8);
      off += 12;
      if (buf.length < off + len) return;
      const rgb = new Uint8Array(buf.subarray(off, off + len));
      off += len;
      crops.push({ w, h, rgb });
    }
    buf = buf.subarray(off);
    const res = waitingResolve;
    waitingResolve = null;
    res(crops);
  };

  pyProc.stdout.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    tryParsePacket();
  });

  const cropViaPython = (filePath, faces) =>
    new Promise((resolve) => {
      waitingResolve = resolve;
      pyProc.stdin.write(JSON.stringify({ path: filePath, faces }) + '\n');
    });

  const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.15 });

  parentPort.on('message', async (msg) => {
    if (msg.type === 'stop') {
      pyProc.stdin.write(JSON.stringify({ stop: true }) + '\n');
      pyProc.stdin.end();
      process.exit(0);
    }
    if (msg.type === 'job') {
      const item = msg.item;
      try {
        const rel = item.rel_path || String(item.r2_key || '').replace(/^DIES NATALIS\/Foto\//, '');
        const filePath = path.join(localRoot, rel);
        const faces = item.faces || [];
        const crops = await cropViaPython(filePath, faces);
        const descriptors = [];
        for (let i = 0; i < crops.length; i++) {
          const crop = crops[i];
          const pf = faces[i];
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
        parentPort.postMessage({ type: 'done', r2_key: item.r2_key, descriptors });
      } catch (err) {
        parentPort.postMessage({ type: 'error', r2_key: item.r2_key, error: err?.message || String(err) });
      }
    }
  });

  parentPort.postMessage({ type: 'ready' });
}
