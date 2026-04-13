import { fetch, type BodyInit } from "undici";
import { getEnv } from "../config/env";

export class ConversionError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "ConversionError";
  }
}

export function needsConversion(mimeType: string, filename?: string): boolean {
  const mt = mimeType.toLowerCase();
  if (mt === "video/quicktime") return true;
  if (filename && filename.toLowerCase().endsWith(".mov")) return true;
  return false;
}

export interface ConversionResult {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

export async function convertToMp4(input: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}): Promise<ConversionResult> {
  if (!needsConversion(input.mimeType, input.filename)) {
    return {
      buffer: input.buffer,
      mimeType: input.mimeType,
      filename: input.filename,
    };
  }
  const env = getEnv();
  try {
    const form = new globalThis.FormData();
    const blob = new globalThis.Blob([input.buffer], { type: input.mimeType });
    form.append("file", blob, input.filename);
    form.append("output_format", "mp4");
    const resp = await fetch(`${env.NCA_TOOLKIT_URL}/convert`, {
      method: "POST",
      body: form as unknown as BodyInit,
    });
    if (!resp.ok) {
      throw new ConversionError(`NCA returned HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as { url?: string };
    if (!data.url) {
      throw new ConversionError("NCA response missing url");
    }
    const dlResp = await fetch(data.url);
    if (!dlResp.ok) {
      throw new ConversionError(
        `Failed to download converted file (HTTP ${dlResp.status})`
      );
    }
    const ab = await dlResp.arrayBuffer();
    const outFilename = input.filename.replace(/\.mov$/i, ".mp4");
    return {
      buffer: Buffer.from(ab),
      mimeType: "video/mp4",
      filename: outFilename,
    };
  } catch (err) {
    if (err instanceof ConversionError) throw err;
    throw new ConversionError("Conversion failed", err);
  }
}
