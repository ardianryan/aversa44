type FaceApiModule = typeof import('@vladmandic/face-api');

let cachedApi: FaceApiModule | null = null;
let loadModelsPromise: Promise<FaceApiModule> | null = null;

/**
 * Dynamically imports @vladmandic/face-api and loads tiny face detector +
 * 68-point tiny landmarks + 128-d recognition models on demand.
 */
export async function loadFaceModels(): Promise<FaceApiModule> {
  if (cachedApi && loadModelsPromise) {
    return loadModelsPromise;
  }
  loadModelsPromise = (async () => {
    const faceapi = await import('@vladmandic/face-api');
    const modelBase = '/models/face-api';
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(modelBase),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelBase),
      faceapi.nets.faceRecognitionNet.loadFromUri(modelBase),
    ]);
    cachedApi = faceapi;
    return faceapi;
  })();
  try {
    return await loadModelsPromise;
  } catch (err) {
    loadModelsPromise = null;
    cachedApi = null;
    throw err;
  }
}

function drawResizedCanvas(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  maxEdge = 1280,
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width
        : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height
        : source.height;
  const scale = Math.min(1, maxEdge / Math.max(1, srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, 0, 0, targetW, targetH);
  }
  return canvas;
}

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk pemindaian wajah.'));
    img.src = url;
  });
}

/**
 * Extracts a single 128-dimensional face descriptor from a selfie/upload
 * (picking the largest detected face). Returns null if no face is found.
 */
export async function extractSingleFaceDescriptor(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
): Promise<number[] | null> {
  const faceapi = await loadFaceModels();
  const canvas = drawResizedCanvas(source, 960);
  const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 });
  const detections = await faceapi
    .detectAllFaces(canvas, options)
    .withFaceLandmarks(true)
    .withFaceDescriptors();

  if (!detections.length) return null;
  const largest = detections.sort((a, b) => {
    const areaA = a.detection.box.width * a.detection.box.height;
    const areaB = b.detection.box.width * b.detection.box.height;
    return areaB - areaA;
  })[0]!;
  return Array.from(largest.descriptor).map((v) => Number(v.toFixed(6)));
}

/**
 * Extracts all face descriptors in a gallery photo URL (used by Admin indexer).
 */
export async function extractAllFaceDescriptorsFromUrl(
  imageUrl: string,
): Promise<Array<{ descriptor: number[]; box: { x: number; y: number; width: number; height: number } }>> {
  const faceapi = await loadFaceModels();
  const img = await loadImageElement(imageUrl);
  const canvas = drawResizedCanvas(img, 1280);
  const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.45 });
  const detections = await faceapi
    .detectAllFaces(canvas, options)
    .withFaceLandmarks(true)
    .withFaceDescriptors();

  return detections.map((d) => ({
    descriptor: Array.from(d.descriptor).map((v) => Number(v.toFixed(6))),
    box: {
      x: Math.round(d.detection.box.x),
      y: Math.round(d.detection.box.y),
      width: Math.round(d.detection.box.width),
      height: Math.round(d.detection.box.height),
    },
  }));
}
