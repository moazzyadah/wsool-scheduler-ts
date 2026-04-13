import { describe, it, expect } from "vitest";
import { buildLogRow } from "../../../src/lib/logs/sheets";

describe("buildLogRow", () => {
  it("contains timestamp + platform URLs for each result", () => {
    const ts = new Date("2026-04-13T10:00:00Z");
    const row = buildLogRow({
      clientName: "acme",
      postText: "Hi",
      results: [
        { platform: "x", success: true, url: "https://x.com/1", timestamp: ts },
        { platform: "facebook", success: true, url: "https://fb.com/1", timestamp: ts },
      ],
    });
    expect(row[0]).toBe("2026-04-13T10:00:00.000Z");
    expect(row).toContain("acme");
    expect(row).toContain("Hi");
    expect(row.some((c) => c.includes("x.com"))).toBe(true);
  });
});
