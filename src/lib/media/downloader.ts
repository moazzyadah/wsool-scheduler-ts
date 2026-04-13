import { fetch } from "undici";

// 500 MB limit — Trigger.dev workers have limited memory
const MAX_DOWNLOAD_BYTES = 500 * 1024 * 1024;

const DRIVE_PATTERNS: RegExp[] = [
  /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
  /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
  /drive\.google\.com\/uc\?id=([a-zA-Z0-9_-]+)/,
  /[?&]id=([a-zA-Z0-9_-]+)/,
];

export function extractDriveId(url: string): string | null {
  if (!url.includes("drive.google.com")) return null;
  for (const pattern of DRIVE_PATTERNS) {
    const m = url.match(pattern);
    if (m && m[1]) return m[1];
  }
  return null;
}

export function normalizeDriveUrl(url: string): string {
  const id = extractDriveId(url);
  if (!id) return url;
  return `https://drive.google.com/uc?id=${id}&export=download`;
}

export interface DownloadedMedia {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export class DownloadError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "DownloadError";
  }
}

export async function downloadMedia(url: string): Promise<DownloadedMedia> {
  const downloadUrl = normalizeDriveUrl(url);
  let response;
  try {
    response = await fetch(downloadUrl, { method: "GET" });
  } catch (err) {
    throw new DownloadError(`Network error downloading ${downloadUrl}`, err);
  }
  if (!response.ok) {
    throw new DownloadError(`HTTP ${response.status} downloading ${downloadUrl}`);
  }

  // Check content-length before buffering to prevent OOM
  const contentLengthStr = response.headers.get("content-length");
  if (contentLengthStr) {
    const contentLength = parseInt(contentLengthStr, 10);
    if (!Number.isNaN(contentLength) && contentLength > MAX_DOWNLOAD_BYTES) {
      throw new DownloadError(
        `File too large: ${contentLength} bytes exceeds ${MAX_DOWNLOAD_BYTES} byte limit`
      );
    }
  }

  const ab = await response.arrayBuffer();
  const buffer = Buffer.from(ab);

  // Double-check actual size in case content-length was wrong
  if (buffer.byteLength > MAX_DOWNLOAD_BYTES) {
    throw new DownloadError(
      `File too large: ${buffer.byteLength} bytes exceeds ${MAX_DOWNLOAD_BYTES} byte limit`
    );
  }

  const contentType = response.headers.get("content-type") ?? "application/octet-stream";
  const disposition = response.headers.get("content-disposition") ?? "";
  const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
  let filename = filenameMatch?.[1]?.replace(/['"]/g, "").trim();
  if (!filename) {
    const id = extractDriveId(url) ?? "file";
    filename = `${id}.bin`;
  }
  return {
    buffer,
    filename,
    mimeType: contentType,
    sizeBytes: buffer.byteLength,
  };
}
