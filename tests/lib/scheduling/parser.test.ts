import { describe, it, expect } from "vitest";
import { parseSchedule, ScheduleParseError } from "../../../src/lib/scheduling/parser";

const NOW = new Date("2026-04-13T10:00:00+03:00"); // Istanbul time

describe("parseSchedule", () => {
  it("parses explicit month+day with PM day-part", () => {
    const d = parseSchedule("3 عصرا 18 أبريل", "Europe/Istanbul", NOW);
    expect(d.getUTCHours()).toBe(12); // 15:00 Istanbul = 12:00 UTC
    expect(d.getUTCDate()).toBe(18);
    expect(d.getUTCMonth()).toBe(3); // April = 3
  });

  it("parses Levantine month name نيسان", () => {
    const d = parseSchedule("10 صباحا 20 نيسان", "Europe/Istanbul", NOW);
    expect(d.getUTCDate()).toBe(20);
    expect(d.getUTCMonth()).toBe(3);
  });

  it("translates Arabic-Indic digits", () => {
    const d = parseSchedule("٣ عصرا ١٨ أبريل", "Europe/Istanbul", NOW);
    expect(d.getUTCDate()).toBe(18);
  });

  it("parses HH:MM explicit time", () => {
    const d = parseSchedule("14:30 18 أبريل", "Europe/Istanbul", NOW);
    expect(d.getUTCHours()).toBe(11); // 14:30 Istanbul = 11:30 UTC
    expect(d.getUTCMinutes()).toBe(30);
  });

  it("parses غدا (tomorrow) with hour", () => {
    const d = parseSchedule("9 صباحا غدا", "Europe/Istanbul", NOW);
    expect(d.getUTCDate()).toBe(14);
  });

  it("rolls to next year if date already passed", () => {
    const now = new Date("2026-12-20T10:00:00+03:00");
    const d = parseSchedule("3 عصرا 18 أبريل", "Europe/Istanbul", now);
    expect(d.getUTCFullYear()).toBe(2027);
  });

  it("throws on empty input", () => {
    expect(() => parseSchedule("", "Europe/Istanbul", NOW)).toThrow(ScheduleParseError);
  });

  it("throws when no time found", () => {
    expect(() => parseSchedule("just some text", "Europe/Istanbul", NOW)).toThrow(ScheduleParseError);
  });
});
