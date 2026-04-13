import { describe, it, expect } from "vitest";
import { buildSummaryMessage } from "../../../src/lib/notify/whatsapp";

describe("buildSummaryMessage", () => {
  it("starts with project title", () => {
    const msg = buildSummaryMessage({
      clientName: "acme",
      results: [],
    });
    expect(msg.startsWith("📁 [wsool-scheduler-ts]")).toBe(true);
  });

  it("lists each platform with status and URL", () => {
    const ts = new Date();
    const msg = buildSummaryMessage({
      clientName: "acme",
      results: [
        { platform: "x", success: true, url: "https://x.com/1", timestamp: ts },
        { platform: "telegram", success: false, error: "no token", timestamp: ts },
      ],
    });
    expect(msg).toContain("x");
    expect(msg).toContain("https://x.com/1");
    expect(msg).toContain("telegram");
    expect(msg).toContain("no token");
  });
});
