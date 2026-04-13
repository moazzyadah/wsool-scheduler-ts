import { describe, it, expect } from "vitest";
import { validateBasicAuth, PayloadSchema } from "../../src/trigger/publishPost";

describe("validateBasicAuth", () => {
  it("accepts correct Basic credentials", () => {
    const header = "Basic " + Buffer.from("test_user:test_pass").toString("base64");
    expect(validateBasicAuth(header)).toBe(true);
  });
  it("rejects wrong credentials", () => {
    const header = "Basic " + Buffer.from("wrong:wrong").toString("base64");
    expect(validateBasicAuth(header)).toBe(false);
  });
  it("rejects missing header", () => {
    expect(validateBasicAuth(undefined)).toBe(false);
  });
});

describe("PayloadSchema", () => {
  it("validates minimal payload", () => {
    const parsed = PayloadSchema.parse({
      clientName: "acme",
      postText: "Hi",
      platforms: ["facebook"],
    });
    expect(parsed.clientName).toBe("acme");
  });
});
