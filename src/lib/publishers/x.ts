import crypto from "node:crypto";
import { fetch } from "undici";
import type { ClientConfig, MediaAsset, PublishResult, AIOutput } from "../../models/schemas";

const TWEET_URL = "https://api.twitter.com/2/tweets";
const UPLOAD_URL = "https://upload.twitter.com/1.1/media/upload.json";

export interface OAuthOpts {
  method: string;
  url: string;
  consumerKey: string;
  consumerSecret: string;
  accessToken: string;
  accessSecret: string;
  extraParams?: Record<string, string>;
}

function percentEncode(s: string): string {
  return encodeURIComponent(s).replace(/[!*'()]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

export function buildOAuthHeader(opts: OAuthOpts): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: opts.consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: opts.accessToken,
    oauth_version: "1.0",
  };

  // extraParams go into the signature base string but NOT into the Authorization header
  const allParams: Record<string, string> = { ...oauthParams, ...(opts.extraParams ?? {}) };

  const paramString = Object.keys(allParams)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(allParams[k]!)}`)
    .join("&");

  const baseString = [opts.method.toUpperCase(), percentEncode(opts.url), percentEncode(paramString)].join("&");

  const signingKey = `${percentEncode(opts.consumerSecret)}&${percentEncode(opts.accessSecret)}`;
  const signature = crypto.createHmac("sha1", signingKey).update(baseString).digest("base64");

  // Only oauth_* params (no extraParams) go into the header
  oauthParams.oauth_signature = signature;

  const headerParams = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k]!)}"`)
    .join(", ");

  return `OAuth ${headerParams}`;
}

async function uploadImage(client: ClientConfig, buffer: Buffer): Promise<string> {
  const b64 = buffer.toString("base64");
  const header = buildOAuthHeader({
    method: "POST",
    url: UPLOAD_URL,
    consumerKey: client.xApiKey!,
    consumerSecret: client.xApiSecret!,
    accessToken: client.xAccessToken!,
    accessSecret: client.xAccessSecret!,
    extraParams: { media_data: b64 },
  });
  const body = new URLSearchParams({ media_data: b64 });
  const resp = await fetch(UPLOAD_URL, {
    method: "POST",
    headers: { authorization: header, "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await resp.json()) as { media_id_string?: string; errors?: unknown };
  if (!data.media_id_string) throw new Error(`X upload failed: ${JSON.stringify(data)}`);
  return data.media_id_string;
}

export async function publishX(
  client: ClientConfig,
  ai: AIOutput,
  media: MediaAsset[]
): Promise<PublishResult> {
  if (!client.xApiKey || !client.xApiSecret || !client.xAccessToken || !client.xAccessSecret) {
    return { platform: "x", success: false, error: "Missing X credentials", timestamp: new Date() };
  }
  try {
    const mediaIds: string[] = [];
    for (const m of media.filter((asset) => asset.mimeType.startsWith("image/")).slice(0, 4)) {
      const dl = await fetch(m.url);
      const buf = Buffer.from(await dl.arrayBuffer());
      const id = await uploadImage(client, buf);
      mediaIds.push(id);
    }
    const body: Record<string, unknown> = { text: ai.xCaption || "" };
    if (mediaIds.length > 0) body.media = { media_ids: mediaIds };
    const header = buildOAuthHeader({
      method: "POST",
      url: TWEET_URL,
      consumerKey: client.xApiKey,
      consumerSecret: client.xApiSecret,
      accessToken: client.xAccessToken,
      accessSecret: client.xAccessSecret,
    });
    const resp = await fetch(TWEET_URL, {
      method: "POST",
      headers: { authorization: header, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await resp.json()) as { data?: { id?: string }; errors?: unknown };
    const tweetId = data.data?.id;
    if (!tweetId) {
      return { platform: "x", success: false, error: "X API returned no tweet ID", timestamp: new Date() };
    }
    return { platform: "x", success: true, url: `https://x.com/i/status/${tweetId}`, timestamp: new Date() };
  } catch (err) {
    return { platform: "x", success: false, error: String(err), timestamp: new Date() };
  }
}
