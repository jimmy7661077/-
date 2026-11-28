import type { PreparedImage } from "../types";

const MAX_DISPLAY_DIMENSION = 1080;
const MAX_RECOGNITION_DIMENSION = 768;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("圖片載入失敗，請確認檔案格式。"));
    img.src = src;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((val) => Math.max(0, Math.min(255, val)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function sampleDominantColors(canvas: HTMLCanvasElement, count = 5): string[] {
  const sampleCanvas = document.createElement("canvas");
  const size = 24;
  sampleCanvas.width = size;
  sampleCanvas.height = size;
  const ctx = sampleCanvas.getContext("2d");
  if (!ctx) return [];

  ctx.drawImage(canvas, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const alpha = data[i + 3];
    if (alpha < 128) continue;

    const qr = Math.round(r / 28) * 28;
    const qg = Math.round(g / 28) * 28;
    const qb = Math.round(b / 28) * 28;
    const key = `${qr}-${qg}-${qb}`;

    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.weight += 1;
    } else {
      buckets.set(key, { r, g, b, weight: 1 });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);
  const chosen: Array<{ r: number; g: number; b: number }> = [];

  for (const bucket of sorted) {
    const avgR = Math.round(bucket.r / bucket.weight);
    const avgG = Math.round(bucket.g / bucket.weight);
    const avgB = Math.round(bucket.b / bucket.weight);

    const isTooClose = chosen.some((c) => {
      const dist = Math.hypot(c.r - avgR, c.g - avgG, c.b - avgB);
      return dist < 44;
    });

    if (!isTooClose) {
      chosen.push({ r: avgR, g: avgG, b: avgB });
      if (chosen.length >= count) break;
    }
  }

  return chosen.map((c) => rgbToHex(c.r, c.g, c.b));
}

function encodeJpeg(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): { dataUrl: string; width: number; height: number; canvas: HTMLCanvasElement } {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("瀏覽器不支援畫布處理。");
  }
  ctx.drawImage(img, 0, 0, width, height);
  return {
    dataUrl: canvas.toDataURL("image/jpeg", quality),
    width,
    height,
    canvas,
  };
}

function buildPreparedImage(img: HTMLImageElement, sourceLabel: string): PreparedImage {
  const display = encodeJpeg(img, MAX_DISPLAY_DIMENSION, 0.88);
  const recognition = encodeJpeg(img, MAX_RECOGNITION_DIMENSION, 0.78);
  const paletteColors = sampleDominantColors(recognition.canvas, 5);
  const base64 = recognition.dataUrl.split(",")[1] || "";

  return {
    dataUrl: display.dataUrl,
    base64,
    mimeType: "image/jpeg",
    width: display.width,
    height: display.height,
    sourceLabel,
    paletteColors,
  };
}

export async function prepareImageFromFile(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("請選擇圖片檔案（JPG、PNG 或 WebP）。");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return buildPreparedImage(img, file.name);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareImageFromUrl(url: string, sourceLabel: string): Promise<PreparedImage> {
  const img = await loadImageElement(url);
  return buildPreparedImage(img, sourceLabel);
}

export function prepareImageFromVideo(video: HTMLVideoElement): PreparedImage {
  const naturalWidth = video.videoWidth || 1280;
  const naturalHeight = video.videoHeight || 720;

  const displayScale = Math.min(1, MAX_DISPLAY_DIMENSION / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * displayScale));
  const height = Math.max(1, Math.round(naturalHeight * displayScale));

  const displayCanvas = document.createElement("canvas");
  displayCanvas.width = width;
  displayCanvas.height = height;
  const displayCtx = displayCanvas.getContext("2d");
  if (!displayCtx) {
    throw new Error("無法擷取相機畫面。");
  }
  displayCtx.drawImage(video, 0, 0, width, height);
  const dataUrl = displayCanvas.toDataURL("image/jpeg", 0.88);

  const recScale = Math.min(1, MAX_RECOGNITION_DIMENSION / Math.max(naturalWidth, naturalHeight));
  const recWidth = Math.max(1, Math.round(naturalWidth * recScale));
  const recHeight = Math.max(1, Math.round(naturalHeight * recScale));
  const recCanvas = document.createElement("canvas");
  recCanvas.width = recWidth;
  recCanvas.height = recHeight;
  const recCtx = recCanvas.getContext("2d");
  if (!recCtx) {
    throw new Error("無法擷取相機畫面。");
  }
  recCtx.drawImage(video, 0, 0, recWidth, recHeight);
  const paletteColors = sampleDominantColors(recCanvas, 5);
  const base64 = recCanvas.toDataURL("image/jpeg", 0.78).split(",")[1] || "";

  return {
    dataUrl,
    base64,
    mimeType: "image/jpeg",
    width,
    height,
    sourceLabel: "相機即時拍攝",
    paletteColors,
  };
}

export async function createThumbnailDataUrl(dataUrl: string): Promise<string> {
  const img = await loadImageElement(dataUrl);
  const thumb = encodeJpeg(img, 320, 0.8);
  return thumb.dataUrl;
}
