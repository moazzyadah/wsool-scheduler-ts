import { fetch } from "undici";
import { getEnv } from "../config/env";
import type { PublishResult } from "../../models/schemas";

const MOAZ_NUMBER = "905530983383";

export function buildSummaryMessage(input: {
  clientName: string;
  results: PublishResult[];
}): string {
  const lines: string[] = [];
  lines.push("📁 [wsool-scheduler-ts]");
  lines.push(`Client: ${input.clientName}`);
  lines.push("");
  for (const r of input.results) {
    const icon = r.success ? "✅" : "❌";
    const tail = r.success ? (r.url ?? "") : `error: ${r.error ?? ""}`;
    lines.push(`${icon} ${r.platform}: ${tail}`);
  }
  return lines.join("\n");
}

export async function notifyWhatsApp(input: { clientName: string; results: PublishResult[] }): Promise<void> {
  const env = getEnv();
  const message = buildSummaryMessage(input);
  const url = `${env.EVOLUTION_API_URL.replace(/\/+$/, "")}/message/sendText/${env.EVOLUTION_INSTANCE}`;
  try {
    await fetch(url, {
      method: "POST",
      headers: { apikey: env.EVOLUTION_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ number: MOAZ_NUMBER, text: message }),
    });
  } catch {
    // Notification failure is non-fatal — never throw from notifier
  }
}
