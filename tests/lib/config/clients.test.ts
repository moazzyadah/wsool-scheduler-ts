import { describe, it, expect } from "vitest";
import { parseClientRow, truthy, findClient } from "../../../src/lib/config/clients";

describe("truthy", () => {
  it("accepts TRUE/1/YES/نعم case-insensitive", () => {
    expect(truthy("TRUE")).toBe(true);
    expect(truthy("1")).toBe(true);
    expect(truthy("yes")).toBe(true);
    expect(truthy("نعم")).toBe(true);
    expect(truthy("FALSE")).toBe(false);
    expect(truthy("")).toBe(false);
    expect(truthy(undefined)).toBe(false);
  });
});

describe("parseClientRow", () => {
  it("maps header row + data row to ClientConfig", () => {
    const headers = ["name", "timezone", "enabled", "xApiKey"];
    const row = ["Acme Corp", "Europe/Istanbul", "TRUE", "key123"];
    const cfg = parseClientRow(headers, row);
    expect(cfg?.name).toBe("Acme Corp");
    expect(cfg?.timezone).toBe("Europe/Istanbul");
    expect(cfg?.enabled).toBe(true);
    expect(cfg?.xApiKey).toBe("key123");
  });

  it("returns null if name missing", () => {
    const headers = ["name", "timezone"];
    const row = ["", "UTC"];
    expect(parseClientRow(headers, row)).toBeNull();
  });
});

describe("findClient", () => {
  it("matches name case-insensitively with trimming", () => {
    const clients = [
      { name: "Acme Corp", timezone: "UTC", enabled: true },
      { name: "Beta Inc", timezone: "UTC", enabled: true },
    ];
    expect(findClient(clients, "  acme corp  ")?.name).toBe("Acme Corp");
    expect(findClient(clients, "UNKNOWN")).toBeNull();
  });
});
