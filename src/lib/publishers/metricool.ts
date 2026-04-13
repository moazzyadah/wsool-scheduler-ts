import { fetch } from "undici";
import { getEnv } from "../config/env";
import type { ClientConfig, MediaAsset, PublishResult, AIOutput } from "../../models/schemas";

export const POLL_INTERVAL_SECONDS = 30;
export const MAX_POLL_ATTEMPTS = 20; // 20 × 30s = 600s = 10 minutes

const BASE_URL = "https://app.metricool.com/api/v2";

export interface StatusClassification {
  terminal: boolean;
  success: boolean;
}

export function classifyStatus(raw: string | undefined): StatusClassification {
  const s = (raw ?? "").toUpperCase();
  if (s === "PUBLISHED" || s === "SUCCESS") return { terminal: true, success: true };
  if (s === "ERROR" || s === "FAILED" || s === "REJECTED") return { terminal: true, success: false };
  return { terminal: false, success: false };
}

interface MetricoolPollResult {
  urls: Record<string, string>;
  errorPlatforms: Set<string>;
  pending: boolean;
}

async function pollOnce(
  blogId: string,
  postId: string,
  headers: Record<string, string>
): Promise<MetricoolPollResult> {
  const resp = await fetch(`${BASE_URL}/scheduler/posts/${postId}?blogId=${blogId}`, { headers });
  if (resp.status === 401 || resp.status === 403) {
    throw new Error(`Metricool auth error (HTTP ${resp.status})`);
  }
  if (!resp.ok) {
    return { urls: {}, errorPlatforms: new Set(), pending: true };
  }
  const data = (await resp.json()) as {
    providers?: Array<{ network?: string; status?: string; url?: string }>;
  };
  const urls: Record<string, string> = {};
  const errorPlatforms = new Set<string>();
  let pending = false;
  for (const p of data.providers ?? []) {
    if (!p.network) continue;
    const status = classifyStatus(p.status);
    if (!status.terminal) {
      pending = true;
      continue;
    }
    if (status.success && p.url) urls[p.network.toLowerCase()] = p.url;
    if (!status.success) errorPlatforms.add(p.network.toLowerCase());
  }
  return { urls, errorPlatforms, pending };
}

export async function publishMetricool(
  client: ClientConfig,
  ai: AIOutput,
  media: MediaAsset[],
  scheduledAt: Date | null,
  waiter: { waitSeconds: (s: number) => Promise<void> }
): Promise<PublishResult[]> {
  const now = new Date();

  if (!client.metricoolBlogId || !client.metricoolUserId) {
    return [
      {
        platform: "metricool",
        success: false,
        error: "Missing Metricool credentials",
        timestamp: now,
      },
    ];
  }
  const env = getEnv();
  const headers: Record<string, string> = {
    "X-Mc-Auth": env.METRICOOL_API_TOKEN,
    "content-type": "application/json",
  };
  const body = {
    blogId: client.metricoolBlogId,
    userId: client.metricoolUserId,
    providers: ["facebook", "instagram", "tiktok", "linkedin"],
    text: ai.facebookCaption || "",
    mediaUrls: media.map((m) => m.url),
    scheduleDate:
      scheduledAt?.toISOString() ?? new Date(Date.now() + 60_000).toISOString(),
  };

  let submitResp;
  try {
    submitResp = await fetch(
      `${BASE_URL}/scheduler/posts?blogId=${client.metricoolBlogId}`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }
    );
  } catch (err) {
    return [
      {
        platform: "metricool",
        success: false,
        error: `Submit failed: ${String(err)}`,
        timestamp: now,
      },
    ];
  }

  if (!submitResp.ok) {
    return [
      {
        platform: "metricool",
        success: false,
        error: `Metricool submit HTTP ${submitResp.status}`,
        timestamp: now,
      },
    ];
  }

  const submitData = (await submitResp.json()) as { id?: string };
  if (!submitData.id) {
    return [
      {
        platform: "metricool",
        success: false,
        error: "No post ID returned",
        timestamp: now,
      },
    ];
  }

  // Poll until all providers reach terminal state or timeout
  let urls: Record<string, string> = {};
  const errorPlatforms = new Set<string>();

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await waiter.waitSeconds(POLL_INTERVAL_SECONDS);
    try {
      const result = await pollOnce(client.metricoolBlogId, submitData.id, headers);
      urls = { ...urls, ...result.urls };
      result.errorPlatforms.forEach((p) => errorPlatforms.add(p));
      if (!result.pending) break;
    } catch (err) {
      return [
        {
          platform: "metricool",
          success: false,
          error: String(err),
          timestamp: now,
        },
      ];
    }
  }

  const results: PublishResult[] = [];
  const networks = ["facebook", "instagram", "tiktok", "linkedin"] as const;
  for (const network of networks) {
    const url = urls[network];
    if (url !== undefined) {
      results.push({ platform: network, success: true, url, timestamp: now });
    } else if (errorPlatforms.has(network)) {
      results.push({
        platform: network,
        success: false,
        error: "Metricool provider error",
        timestamp: now,
      });
    }
  }

  if (results.length === 0) {
    results.push({
      platform: "metricool",
      success: false,
      error: "Polling timed out",
      timestamp: now,
    });
  }

  return results;
}
