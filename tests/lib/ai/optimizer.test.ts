import { describe, it, expect } from "vitest";
import { buildPrompt, emptyOutput } from "../../../src/lib/ai/optimizer";

describe("buildPrompt", () => {
  it("includes raw text and all platforms", () => {
    const p = buildPrompt("Hello world", ["facebook", "instagram", "x"]);
    expect(p).toContain("Hello world");
    expect(p).toContain("facebook");
    expect(p).toContain("instagram");
    expect(p).toContain("x");
  });
});

describe("emptyOutput", () => {
  it("has zero tokens and empty captions", () => {
    const o = emptyOutput();
    expect(o.totalTokens).toBe(0);
    expect(o.facebookCaption).toBe("");
    expect(o.hashtags).toEqual([]);
  });
});
