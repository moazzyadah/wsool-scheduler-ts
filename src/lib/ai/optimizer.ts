import Anthropic from "@anthropic-ai/sdk";
import { getEnv } from "../config/env";
import { AIOutputSchema, type AIOutput } from "../../models/schemas";

const MODEL = "claude-sonnet-4-6";

export function emptyOutput(): AIOutput {
  return {
    facebookCaption: "",
    instagramCaption: "",
    tiktokCaption: "",
    linkedinCaption: "",
    xCaption: "",
    telegramCaption: "",
    hashtags: [],
    totalTokens: 0,
  };
}

export function buildPrompt(rawText: string, platforms: string[]): string {
  return [
    "You are a social media content optimizer. Given the raw post below, produce platform-specific captions as strict JSON.",
    "",
    "Raw post:",
    rawText,
    "",
    `Platforms: ${platforms.join(", ")}`,
    "",
    "Respond with JSON matching this schema:",
    "{",
    '  "facebookCaption": string,',
    '  "instagramCaption": string,',
    '  "tiktokCaption": string,',
    '  "linkedinCaption": string,',
    '  "xCaption": string (max 280 chars),',
    '  "telegramCaption": string,',
    '  "hashtags": string[]',
    "}",
    "",
    "Only output valid JSON. No markdown, no prose.",
  ].join("\n");
}

export async function optimize(rawText: string, platforms: string[]): Promise<AIOutput> {
  const env = getEnv();
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const resp = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: buildPrompt(rawText, platforms) }],
    });
    const text = resp.content
      .filter((c) => c.type === "text")
      .map((c) => (c as { type: "text"; text: string }).text)
      .join("");
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const jsonText = jsonMatch ? jsonMatch[0] : "{}";
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const withTokens = {
      ...parsed,
      totalTokens: (resp.usage?.input_tokens ?? 0) + (resp.usage?.output_tokens ?? 0),
    };
    const safe = AIOutputSchema.safeParse(withTokens);
    if (!safe.success) {
      console.warn("AI output schema validation failed", safe.error.issues);
      return emptyOutput();
    }
    return safe.data;
  } catch (err) {
    // Only swallow Zod/JSON parsing errors — re-throw network/auth failures
    if (err instanceof SyntaxError) {
      console.warn("Failed to parse AI response JSON", String(err));
      return emptyOutput();
    }
    // Re-throw API errors and unknown errors so Trigger.dev can retry transient failures
    throw err;
  }
}
