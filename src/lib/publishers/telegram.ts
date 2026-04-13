import { fetch } from "undici";
import type { ClientConfig, MediaAsset, PublishResult, AIOutput } from "../../models/schemas";

export function buildMessageUrl(chatId: string, messageId: number | null): string {
  if (messageId == null) return "";
  const chatStr = String(chatId);
  if (chatStr.startsWith("-100")) {
    return `https://t.me/c/${chatStr.replace(/^-100/, "")}/${messageId}`;
  }
  return `https://t.me/${chatStr.replace(/^@/, "")}/${messageId}`;
}

export async function publishTelegram(
  client: ClientConfig,
  ai: AIOutput,
  media: MediaAsset[]
): Promise<PublishResult> {
  if (!client.telegramBotToken || !client.telegramChatId) {
    return { platform: "telegram", success: false, error: "Missing Telegram credentials", timestamp: new Date() };
  }
  const token = client.telegramBotToken;
  const chatId = client.telegramChatId;
  const caption = ai.telegramCaption || "";
  const baseUrl = `https://api.telegram.org/bot${token}`;

  try {
    if (media.length === 0) {
      const resp = await fetch(`${baseUrl}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: caption }),
      });
      const data = (await resp.json()) as { ok: boolean; result?: { message_id: number }; description?: string };
      if (!data.ok) return { platform: "telegram", success: false, error: data.description ?? "Telegram error", timestamp: new Date() };
      return { platform: "telegram", success: true, url: buildMessageUrl(chatId, data.result?.message_id ?? null), timestamp: new Date() };
    }
    if (media.length === 1) {
      const m = media[0]!;
      const isVideo = m.mimeType.startsWith("video/");
      const endpoint = isVideo ? "sendVideo" : "sendPhoto";
      const mediaField = isVideo ? "video" : "photo";
      const body: Record<string, unknown> = { chat_id: chatId, caption };
      body[mediaField] = m.url;
      const resp = await fetch(`${baseUrl}/${endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as { ok: boolean; result?: { message_id: number }; description?: string };
      if (!data.ok) return { platform: "telegram", success: false, error: data.description ?? "Telegram error", timestamp: new Date() };
      return { platform: "telegram", success: true, url: buildMessageUrl(chatId, data.result?.message_id ?? null), timestamp: new Date() };
    }
    // Carousel — sendMediaGroup with caption on first item only
    const group = media.map((m, idx) => ({
      type: m.mimeType.startsWith("video/") ? "video" : "photo",
      media: m.url,
      caption: idx === 0 ? caption : undefined,
    }));
    const resp = await fetch(`${baseUrl}/sendMediaGroup`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, media: group }),
    });
    const data = (await resp.json()) as { ok: boolean; result?: Array<{ message_id: number }>; description?: string };
    if (!data.ok) return { platform: "telegram", success: false, error: data.description ?? "Telegram error", timestamp: new Date() };
    const firstId = data.result?.[0]?.message_id ?? null;
    return { platform: "telegram", success: true, url: buildMessageUrl(chatId, firstId), timestamp: new Date() };
  } catch (err) {
    return { platform: "telegram", success: false, error: String(err), timestamp: new Date() };
  }
}
