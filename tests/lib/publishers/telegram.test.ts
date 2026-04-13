import { describe, it, expect } from "vitest";
import { buildMessageUrl } from "../../../src/lib/publishers/telegram";

describe("buildMessageUrl", () => {
  it("strips -100 prefix from supergroup chat IDs", () => {
    expect(buildMessageUrl("-1001234567890", 42)).toBe("https://t.me/c/1234567890/42");
  });

  it("handles positive chat IDs (public channels)", () => {
    expect(buildMessageUrl("mychannel", 42)).toBe("https://t.me/mychannel/42");
  });

  it("returns empty string when messageId missing", () => {
    expect(buildMessageUrl("-1001234567890", null)).toBe("");
  });
});
