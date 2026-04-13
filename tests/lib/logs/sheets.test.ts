import { describe, it, expect } from "vitest";
import { columnLetter, buildLogRow } from "../../../src/lib/logs/sheets";

describe("columnLetter", () => {
  it("A for 1, Z for 26, AA for 27, AZ for 52, BA for 53", () => {
    expect(columnLetter(1)).toBe("A");
    expect(columnLetter(26)).toBe("Z");
    expect(columnLetter(27)).toBe("AA");
    expect(columnLetter(52)).toBe("AZ");
    expect(columnLetter(53)).toBe("BA");
  });
});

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
