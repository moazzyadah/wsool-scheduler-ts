import { describe, it, expect } from "vitest";
import { getEnv } from "../../../src/lib/config/env";

describe("getEnv", () => {
  it("reads all required vars", () => {
    const env = getEnv();
    expect(env.WEBHOOK_AUTH_USER).toBe("test_user");
    expect(env.S3_BUCKET).toBe("test-bucket");
    expect(env.EVOLUTION_INSTANCE).toBe("test_instance");
  });

  it("throws on missing required var", () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    expect(() => getEnv({ fresh: true })).toThrow();
    process.env.ANTHROPIC_API_KEY = saved;
  });
});
