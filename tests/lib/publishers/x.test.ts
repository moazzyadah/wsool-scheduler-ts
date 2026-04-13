import { describe, it, expect } from "vitest";
import { buildOAuthHeader } from "../../../src/lib/publishers/x";

describe("buildOAuthHeader", () => {
  it("produces header starting with OAuth and includes signature", () => {
    const header = buildOAuthHeader({
      method: "POST",
      url: "https://api.twitter.com/2/tweets",
      consumerKey: "ck",
      consumerSecret: "cs",
      accessToken: "at",
      accessSecret: "as",
    });
    expect(header.startsWith("OAuth ")).toBe(true);
    expect(header).toContain("oauth_signature=");
    expect(header).toContain('oauth_consumer_key="ck"');
  });

  it("includes extraParams in signature base but not in header", () => {
    const h = buildOAuthHeader({
      method: "POST",
      url: "https://upload.twitter.com/1.1/media/upload.json",
      consumerKey: "ck",
      consumerSecret: "cs",
      accessToken: "at",
      accessSecret: "as",
      extraParams: { media_data: "BASE64DATA" },
    });
    expect(h).not.toContain("media_data");
    expect(h).toContain("oauth_signature=");
  });
});
