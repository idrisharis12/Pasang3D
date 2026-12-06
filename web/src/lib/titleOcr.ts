import type { RepairSession } from "../types/repair";

interface OcrWorkerLike {
  recognize: (image: HTMLCanvasElement | string) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
}

let workerPromise: Promise<OcrWorkerLike> | null = null;

async function getOcrWorker(): Promise<OcrWorkerLike> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const mod = await import("tesseract.js");
      const worker = await mod.createWorker("eng");
      return worker as unknown as OcrWorkerLike;
    })();
  }
  return workerPromise;
}

/**
 * Draw a high-contrast grayscale crop into an offscreen canvas so printed titles
 * (e.g. "BILLY", "LACK", "PANASONIC", "KHIND") read accurately under indoor lighting.
 */
function preprocessToCanvas(
  source: HTMLVideoElement | HTMLImageElement,
  cropCenter: boolean
): HTMLCanvasElement | null {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!srcW || !srcH) return null;

  const sx = cropCenter ? Math.round(srcW * 0.14) : 0;
  const sy = cropCenter ? Math.round(srcH * 0.18) : 0;
  const sw = cropCenter ? Math.round(srcW * 0.72) : srcW;
  const sh = cropCenter ? Math.round(srcH * 0.64) : srcH;

  const targetW = Math.min(720, Math.max(360, sw));
  const targetH = Math.round((sh / sw) * targetW);

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);

  // Boost contrast in grayscale so bold printed box/manual titles pop cleanly
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const boosted = Math.max(0, Math.min(255, (lum - 128) * 1.85 + 128));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export interface TitleScanResult {
  rawText: string;
  detectedTitle: string | null;
  matchedSession: RepairSession | null;
}

const KNOWN_TITLE_PATTERNS: Array<{ sessionId: string; display: string; regex: RegExp }> = [
  {
    sessionId: "ikea-billy-bookcase",
    display: "BILLY",
    regex: /\b(B[I1L][L1][L1]Y|8ILLY|BOOKCASE|AA[- ]?228910[58]|131372)\b/i,
  },
  {
    sessionId: "ikea-lack-cam-bracket",
    display: "LACK",
    regex: /\b(L[A4]CK|1ACK|LAOK|AA[- ]?207276|AA[- ]?472482|115980)\b/i,
  },
  {
    sessionId: "panasonic-fridge-shelf-clip",
    display: "PANASONIC",
    regex: /\b(PANAS[O0]NIC|NR[- ]?BL307|E[- ]?CLIP|FRIDGE|PETI\s*SEJUK)\b/i,
  },
  {
    sessionId: "khind-fan-neck-joint",
    display: "KHIND",
    regex: /\b(KH[I1]ND|SF[- ]?1682|SF[- ]?TILT|STAND\s*FAN|KIPAS)\b/i,
  },
];

const EXTRA_IKEA_TITLES = /\b(KALLAX|MICKE|ALEX|MALM|HEMNES|POANG|POÄNG|IKEA)\b/i;

export function matchTitleFromOcrText(
  rawText: string,
  sessions: RepairSession[]
): TitleScanResult {
  const cleaned = rawText
    .replace(/[\r\n]+/g, " ")
    .replace(/[^a-zA-Z0-9\- ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return { rawText: "", detectedTitle: null, matchedSession: null };
  }

  for (const pat of KNOWN_TITLE_PATTERNS) {
    if (pat.regex.test(cleaned)) {
      const matched = sessions.find((s) => s.id === pat.sessionId) ?? null;
      return {
        rawText: cleaned,
        detectedTitle: pat.display,
        matchedSession: matched,
      };
    }
  }

  const extraMatch = cleaned.match(EXTRA_IKEA_TITLES);
  if (extraMatch) {
    return {
      rawText: cleaned,
      detectedTitle: extraMatch[1].toUpperCase(),
      matchedSession: null,
    };
  }

  // Fallback: extract any crisp uppercase-like word (4+ letters) as a readable title candidate
  const wordMatch = cleaned.match(/\b[A-Za-z][A-Za-z0-9\-]{3,18}\b/);
  return {
    rawText: cleaned,
    detectedTitle: wordMatch ? wordMatch[0].toUpperCase() : null,
    matchedSession: null,
  };
}

export async function scanProductTitleFromVideo(
  video: HTMLVideoElement,
  sessions: RepairSession[]
): Promise<TitleScanResult> {
  const canvas = preprocessToCanvas(video, true);
  if (!canvas) {
    return { rawText: "", detectedTitle: null, matchedSession: null };
  }
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(canvas);
  return matchTitleFromOcrText(data.text || "", sessions);
}

export async function scanProductTitleFromDataUrl(
  dataUrl: string,
  sessions: RepairSession[]
): Promise<TitleScanResult> {
  if (!dataUrl.startsWith("data:image/")) {
    return { rawText: "", detectedTitle: null, matchedSession: null };
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Image decode failed"));
    el.src = dataUrl;
  });
  const canvas = preprocessToCanvas(img, false);
  if (!canvas) {
    return { rawText: "", detectedTitle: null, matchedSession: null };
  }
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(canvas);
  return matchTitleFromOcrText(data.text || "", sessions);
}
