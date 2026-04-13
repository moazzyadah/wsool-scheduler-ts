import { describe, it, expect } from "vitest";
import { sanitizeFilename } from "../../../src/lib/media/uploader";

describe("sanitizeFilename", () => {
  it("preserves extension and appends timestamp", () => {
    const out = sanitizeFilename("photo.jpg", 1700000000000);
    expect(out).toMatch(/^photo_1700000000000\.jpg$/);
  });

  it("strips unsafe characters", () => {
    const out = sanitizeFilename("my file (1) [final]!.jpg", 1700000000000);
    expect(out).toMatch(/^my_file_1_final_1700000000000\.jpg$/);
  });

  it("truncates very long base stem before timestamp", () => {
    const long = "a".repeat(300);
    const out = sanitizeFilename(`${long}.jpg`, 1700000000000);
    expect(out.length).toBeLessThanOrEqual(220);
    expect(out.endsWith("_1700000000000.jpg")).toBe(true);
  });

  it("defaults to .bin if no extension", () => {
    const out = sanitizeFilename("noext", 1700000000000);
    expect(out).toMatch(/^noext_1700000000000\.bin$/);
  });
});
