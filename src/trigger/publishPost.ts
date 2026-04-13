import { task, wait, logger } from "@trigger.dev/sdk";
import crypto from "node:crypto";
import { getEnv } from "../lib/config/env";
import { loadClient } from "../lib/config/clients";
import { downloadMedia } from "../lib/media/downloader";
import { convertToMp4 } from "../lib/media/converter";
import { uploadMedia } from "../lib/media/uploader";
import { optimize } from "../lib/ai/optimizer";
import { parseSchedule, ScheduleParseError } from "../lib/scheduling/parser";
import { publishMetricool } from "../lib/publishers/metricool";
import { publishX } from "../lib/publishers/x";
import { publishTelegram } from "../lib/publishers/telegram";
import { appendLogRow, buildLogRow } from "../lib/logs/sheets";
import { notifyWhatsApp } from "../lib/notify/whatsapp";
import { WebhookPayloadSchema, type PublishResult, type MediaAsset } from "../models/schemas";

export const PayloadSchema = WebhookPayloadSchema;

export function validateBasicAuth(header: string | undefined): boolean {
  const env = getEnv();
  if (!header || !header.startsWith("Basic ")) return false;
  const expected =
    "Basic " +
    Buffer.from(`${env.WEBHOOK_AUTH_USER}:${env.WEBHOOK_AUTH_PASS}`).toString("base64");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const publishPost = task({
  id: "publishPost",
  maxDuration: 1800, // 30 min
  retry: { maxAttempts: 2 },
  run: async (payload: unknown) => {
    const parsed = PayloadSchema.parse(payload);
    logger.info("Starting publishPost", { clientName: parsed.clientName });

    // 1. Load client config
    const client = await loadClient(parsed.clientName);
    if (!client) throw new Error(`Unknown client: ${parsed.clientName}`);
    if (!client.enabled) throw new Error(`Client disabled: ${parsed.clientName}`);

    // 2. Parse schedule
    let scheduledAt: Date | null = null;
    if (parsed.scheduledTime) {
      try {
        scheduledAt = parseSchedule(parsed.scheduledTime, client.timezone);
        logger.info("Parsed schedule", { scheduledAt: scheduledAt.toISOString() });
      } catch (err) {
        if (err instanceof ScheduleParseError) {
          logger.warn("Schedule parse failed, publishing immediately", { error: err.message });
        } else throw err;
      }
    }

    // 3. Download + convert + upload media
    const rawUrls = parsed.mediaUrls ?? (parsed.mediaUrl ? [parsed.mediaUrl] : []);
    const media: MediaAsset[] = [];
    for (const url of rawUrls) {
      const dl = await downloadMedia(url);
      const conv = await convertToMp4(dl);
      const up = await uploadMedia({ buffer: conv.buffer, filename: conv.filename, mimeType: conv.mimeType });
      media.push({
        filename: conv.filename,
        mimeType: conv.mimeType,
        url: up.url,
        sizeBytes: conv.buffer.byteLength,
      });
    }
    logger.info("Media ready", { count: media.length });

    // 4. AI optimize
    const ai = await optimize(parsed.postText, parsed.platforms);
    logger.info("AI optimized", { tokens: ai.totalTokens });

    // 5. Metricool
    const metricoolResults = await publishMetricool(client, ai, media, scheduledAt, {
      waitSeconds: async (s) => {
        await wait.for({ seconds: s });
      },
    });

    // 6. Schedule-aware wait before X + Telegram
    if (scheduledAt && scheduledAt.getTime() > Date.now() + 5 * 60_000) {
      logger.info("Waiting until scheduled time for X + Telegram", {
        scheduledAt: scheduledAt.toISOString(),
      });
      await wait.until({ date: scheduledAt });
    }

    // 7. X
    const xResult = await publishX(client, ai, media);

    // 8. Telegram
    const tgResult = await publishTelegram(client, ai, media);

    // 9. Collate results
    const allResults: PublishResult[] = [...metricoolResults, xResult, tgResult];

    // 10. Log + notify (never throw)
    try {
      if (client.sheetLogId && client.sheetLogTab) {
        const row = buildLogRow({ clientName: client.name, postText: parsed.postText, results: allResults });
        await appendLogRow(client.sheetLogId, client.sheetLogTab, row);
      }
    } catch (err) {
      logger.error("Sheets log failed", { error: String(err) });
    }
    try {
      await notifyWhatsApp({ clientName: client.name, results: allResults });
    } catch (err) {
      logger.error("WhatsApp notify failed", { error: String(err) });
    }

    return { results: allResults };
  },
});
