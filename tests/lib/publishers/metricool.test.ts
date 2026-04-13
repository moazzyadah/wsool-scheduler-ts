import { describe, it, expect } from "vitest";
import { classifyStatus, POLL_INTERVAL_SECONDS, MAX_POLL_ATTEMPTS } from "../../../src/lib/publishers/metricool";

describe("classifyStatus", () => {
  it("PUBLISHED is terminal success", () => {
    const r = classifyStatus("PUBLISHED");
    expect(r.terminal).toBe(true);
    expect(r.success).toBe(true);
  });
  it("ERROR is terminal failure", () => {
    const r = classifyStatus("ERROR");
    expect(r.terminal).toBe(true);
    expect(r.success).toBe(false);
  });
  it("PENDING keeps polling", () => {
    const r = classifyStatus("PENDING");
    expect(r.terminal).toBe(false);
  });
});

describe("constants", () => {
  it("poll interval is 30s per user requirement", () => {
    expect(POLL_INTERVAL_SECONDS).toBe(30);
  });
  it("max attempts × interval >= 600 seconds", () => {
    expect(MAX_POLL_ATTEMPTS * POLL_INTERVAL_SECONDS).toBeGreaterThanOrEqual(600);
  });
});
