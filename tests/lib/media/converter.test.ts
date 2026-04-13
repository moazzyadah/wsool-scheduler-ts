import { describe, it, expect } from "vitest";
import { needsConversion } from "../../../src/lib/media/converter";

describe("needsConversion", () => {
  it("returns true for video/quicktime (MOV)", () => {
    expect(needsConversion("video/quicktime")).toBe(true);
    expect(needsConversion("VIDEO/QUICKTIME")).toBe(true);
  });

  it("returns true for .mov file extension", () => {
    expect(needsConversion("application/octet-stream", "clip.MOV")).toBe(true);
    expect(needsConversion("application/octet-stream", "clip.mov")).toBe(true);
  });

  it("returns false for MP4", () => {
    expect(needsConversion("video/mp4")).toBe(false);
    expect(needsConversion("video/mp4", "clip.mp4")).toBe(false);
  });

  it("returns false for images", () => {
    expect(needsConversion("image/jpeg")).toBe(false);
  });
});
