import { describe, it, expect } from "vitest";
import { extractDriveId, normalizeDriveUrl } from "../../../src/lib/media/downloader";

describe("extractDriveId", () => {
  it("extracts from /file/d/ID/view", () => {
    expect(extractDriveId("https://drive.google.com/file/d/ABC123xyz/view")).toBe("ABC123xyz");
  });

  it("extracts from ?id=ID query", () => {
    expect(extractDriveId("https://drive.google.com/open?id=ABC123xyz")).toBe("ABC123xyz");
  });

  it("extracts from uc?id=ID", () => {
    expect(extractDriveId("https://drive.google.com/uc?id=ABC123xyz&export=download")).toBe("ABC123xyz");
  });

  it("returns null for non-Drive URL", () => {
    expect(extractDriveId("https://example.com/file.jpg")).toBeNull();
  });
});

describe("normalizeDriveUrl", () => {
  it("converts share URL to direct download URL", () => {
    const url = "https://drive.google.com/file/d/ABC123xyz/view";
    expect(normalizeDriveUrl(url)).toBe("https://drive.google.com/uc?id=ABC123xyz&export=download");
  });

  it("leaves non-Drive URLs unchanged", () => {
    const url = "https://example.com/file.jpg";
    expect(normalizeDriveUrl(url)).toBe(url);
  });
});
