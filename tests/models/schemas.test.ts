import { describe, it, expect } from "vitest";
import {
  WebhookPayloadSchema,
  ClientConfigSchema,
  PublishResultSchema,
  MediaAssetSchema,
  AIOutputSchema,
} from "../../src/models/schemas";

describe("WebhookPayloadSchema", () => {
  it("accepts camelCase fields from Google Apps Script", () => {
    const payload = {
      clientName: "acme",
      postText: "Hello world",
      mediaUrl: "https://drive.google.com/file/d/abc123/view",
      scheduledTime: "3 عصرا 18 أبريل",
      platforms: ["facebook", "instagram"],
    };
    const parsed = WebhookPayloadSchema.parse(payload);
    expect(parsed.clientName).toBe("acme");
    expect(parsed.platforms).toEqual(["facebook", "instagram"]);
  });

  it("rejects missing required fields", () => {
    expect(() => WebhookPayloadSchema.parse({})).toThrow();
  });
});

describe("ClientConfigSchema", () => {
  it("accepts minimal config with required name", () => {
    const parsed = ClientConfigSchema.parse({ name: "acme", timezone: "Europe/Istanbul" });
    expect(parsed.name).toBe("acme");
  });
});

describe("PublishResultSchema", () => {
  it("has default timestamp", () => {
    const parsed = PublishResultSchema.parse({
      platform: "x",
      success: true,
      url: "https://x.com/123",
    });
    expect(parsed.timestamp).toBeInstanceOf(Date);
  });
});

describe("MediaAssetSchema", () => {
  it("accepts buffer-like asset", () => {
    const parsed = MediaAssetSchema.parse({
      filename: "a.jpg",
      mimeType: "image/jpeg",
      url: "https://cdn.example.com/a.jpg",
      sizeBytes: 1024,
    });
    expect(parsed.mimeType).toBe("image/jpeg");
  });
});

describe("AIOutputSchema", () => {
  it("applies defaults for all fields when given empty input", () => {
    const parsed = AIOutputSchema.parse({});
    expect(parsed.facebookCaption).toBe("");
    expect(parsed.xCaption).toBe("");
    expect(parsed.hashtags).toEqual([]);
    expect(parsed.totalTokens).toBe(0);
  });

  it("preserves provided captions and hashtags", () => {
    const parsed = AIOutputSchema.parse({
      facebookCaption: "Hello FB",
      hashtags: ["a", "b"],
      totalTokens: 123,
    });
    expect(parsed.facebookCaption).toBe("Hello FB");
    expect(parsed.hashtags).toEqual(["a", "b"]);
    expect(parsed.totalTokens).toBe(123);
  });
});

describe("ClientConfigSchema defaults", () => {
  it("applies timezone=UTC and enabled=true when omitted", () => {
    const parsed = ClientConfigSchema.parse({ name: "acme" });
    expect(parsed.timezone).toBe("UTC");
    expect(parsed.enabled).toBe(true);
  });
});
