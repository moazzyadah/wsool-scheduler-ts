export class ScheduleParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScheduleParseError";
  }
}

const AR_DIGIT_MAP: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

// Month names → 1-based month number (MSA + Levantine variants)
const MONTHS: Record<string, number> = {
  "يناير": 1, "كانون الثاني": 1,
  "فبراير": 2, "شباط": 2,
  "مارس": 3, "آذار": 3, "اذار": 3,
  "أبريل": 4, "ابريل": 4, "نيسان": 4,
  "مايو": 5, "أيار": 5, "ايار": 5,
  "يونيو": 6, "يونية": 6, "حزيران": 6,
  "يوليو": 7, "يولية": 7, "تموز": 7,
  "أغسطس": 8, "اغسطس": 8, "آب": 8, "اب": 8,
  "سبتمبر": 9, "أيلول": 9, "ايلول": 9,
  "أكتوبر": 10, "اكتوبر": 10, "تشرين الأول": 10, "تشرين الاول": 10,
  "نوفمبر": 11, "تشرين الثاني": 11,
  "ديسمبر": 12, "كانون الأول": 12, "كانون الاول": 12,
};

// Arabic weekday → JS getDay() (0=Sunday, 1=Monday … 6=Saturday)
// Python uses ISO weekday (Monday=0) but we translate here to JS convention.
const WEEKDAYS: Record<string, number> = {
  "الإثنين": 1, "الاثنين": 1, "الأثنين": 1,
  "الثلاثاء": 2, "الأربعاء": 3, "الاربعاء": 3,
  "الخميس": 4, "الجمعة": 5,
  "السبت": 6, "الأحد": 0, "الاحد": 0,
};

const PM_WORDS = ["مساءً", "مساء", "مساءا", "عصرًا", "عصرا", "ظهرًا", "ظهرا", "ليلا", "ليلًا", "pm"];
const AM_WORDS = ["صباحًا", "صباحا", "فجرا", "فجرًا", "am"];

function normalize(text: string): string {
  let t = text.trim();
  t = t.replace(/[٠-٩]/g, (d) => AR_DIGIT_MAP[d] ?? d);
  t = t.replace(/\s+/g, " ");
  return t;
}

function applyDaypart(hour: number, textLower: string): number {
  if (PM_WORDS.some((w) => textLower.includes(w)) && hour >= 1 && hour < 12) return hour + 12;
  if (AM_WORDS.some((w) => textLower.includes(w)) && hour === 12) return 0;
  return hour;
}

/**
 * Find all start positions of `needle` within `haystack`.
 */
function allPositions(haystack: string, needle: string): number[] {
  const out: number[] = [];
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    out.push(i);
    i = haystack.indexOf(needle, i + 1);
  }
  return out;
}

/**
 * Extract time from normalized text.
 * Priorities (same as Python):
 *   1. Explicit HH:MM
 *   2. Bare hour digit closest to day-part word, skipping digits before month names
 *   3. First bare digit 0-23 not immediately followed by month name
 */
function extractTime(text: string): { hour: number | null; minute: number } {
  // 1. Explicit HH:MM wins
  const hhmm = text.match(/(\d{1,2}):(\d{2})/);
  if (hhmm) {
    return { hour: parseInt(hhmm[1]!, 10), minute: parseInt(hhmm[2]!, 10) };
  }

  const lower = text.toLowerCase();

  // Collect positions of all day-part words
  const daypartPositions: number[] = [];
  for (const word of [...PM_WORDS, ...AM_WORDS]) {
    daypartPositions.push(...allPositions(lower, word));
  }

  // Find all bare digit tokens (handle Arabic multi-byte chars carefully)
  // We look for sequences of ASCII digits not preceded/followed by more digits.
  // Use a simple scan rather than \b which is unreliable around Arabic.
  type Candidate = { val: number; pos: number };
  const candidates: Candidate[] = [];

  const digitRe = /\d+/g;
  let m: RegExpExecArray | null;
  while ((m = digitRe.exec(text)) !== null) {
    // Ensure it's standalone — not part of HH:MM (skip if preceded by colon or followed by colon+digits)
    const before = m.index > 0 ? text[m.index - 1] : null;
    const after = text[m.index + m[0].length];
    if (before === ":") continue; // minutes portion of HH:MM
    if (after === ":") continue;  // hours portion of HH:MM — skip, handled above

    const val = parseInt(m[0], 10);
    if (val < 0 || val > 23) continue;

    // Skip if immediately followed (within 15 chars) by a month name
    const tail = text.slice(m.index + m[0].length, m.index + m[0].length + 20);
    const tailTrimmed = tail.trimStart();
    if (Object.keys(MONTHS).some((name) => tailTrimmed.startsWith(name))) continue;

    candidates.push({ val, pos: m.index });
  }

  if (candidates.length === 0) return { hour: null, minute: 0 };

  // 2. If day-part words present, pick candidate closest to any day-part position
  if (daypartPositions.length > 0) {
    let best: Candidate | null = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      for (const dp of daypartPositions) {
        const dist = Math.abs(c.pos - dp);
        if (dist < bestDist) {
          bestDist = dist;
          best = c;
        }
      }
    }
    if (best !== null) return { hour: best.val, minute: 0 };
  }

  // 3. Fallback: first candidate
  return { hour: candidates[0]!.val, minute: 0 };
}

/**
 * Extract (month, day) from normalized text by finding a month name
 * then picking the nearest digit (1-31) not part of HH:MM.
 */
function extractMonthDay(text: string): { month: number | null; day: number | null } {
  for (const [name, num] of Object.entries(MONTHS)) {
    const monthPos = text.indexOf(name);
    if (monthPos === -1) continue;

    const candidates: { dist: number; val: number }[] = [];
    const digitRe = /\d+/g;
    let m: RegExpExecArray | null;
    while ((m = digitRe.exec(text)) !== null) {
      // Skip if preceded by colon (minutes of HH:MM)
      if (m.index > 0 && text[m.index - 1] === ":") continue;
      // Skip if followed by colon (hours of HH:MM)
      const after = text[m.index + m[0].length];
      if (after === ":") continue;

      const val = parseInt(m[0], 10);
      if (val >= 1 && val <= 31) {
        candidates.push({ dist: Math.abs(m.index - monthPos), val });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.dist - b.dist);
      return { month: num, day: candidates[0]!.val };
    }
    return { month: num, day: null };
  }
  return { month: null, day: null };
}

/**
 * Detect relative day references and return the target UTC Date
 * (keeping the same time-of-day as `now`, to be replaced by caller).
 */
function extractRelativeDay(text: string, now: Date): Date | null {
  if (text.includes("بعد غد")) return new Date(now.getTime() + 2 * 86_400_000);
  if (text.includes("غدا") || text.includes("غدًا") || text.includes("بكرة") || text.includes("بكره")) {
    return new Date(now.getTime() + 86_400_000);
  }
  if (text.includes("اليوم")) return new Date(now);
  for (const [name, wd] of Object.entries(WEEKDAYS)) {
    if (text.includes(name)) {
      const nowDay = now.getDay(); // JS: 0=Sunday
      let delta = (wd - nowDay + 7) % 7;
      if (delta === 0) delta = 7;
      return new Date(now.getTime() + delta * 86_400_000);
    }
  }
  return null;
}

/**
 * Build a UTC Date representing (year, month1, day, hour, minute) in `tz`.
 *
 * Strategy (same correctness as Python's `datetime(..., tzinfo=zone)`):
 *  - Start with a naive UTC guess: treat wall-clock as UTC
 *  - Ask Intl.DateTimeFormat what that UTC instant looks like in the tz
 *  - Compute offset = tzDisplayed - utcGuess
 *  - Return utcGuess - offset
 */
function zonedDate(
  year: number,
  month1: number,
  day: number,
  hour: number,
  minute: number,
  tz: string,
): Date {
  // Naive UTC guess (treat desired wall-clock as UTC)
  const guess = Date.UTC(year, month1 - 1, day, hour, minute, 0);

  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  });

  const parts = Object.fromEntries(
    dtf.formatToParts(new Date(guess)).map((p) => [p.type, p.value]),
  );

  const displayedUtc = Date.UTC(
    parseInt(parts["year"]!, 10),
    parseInt(parts["month"]!, 10) - 1,
    parseInt(parts["day"]!, 10),
    // "24" means midnight next day — normalize to 0
    parseInt(parts["hour"] === "24" ? "0" : parts["hour"]!, 10),
    parseInt(parts["minute"]!, 10),
    parseInt(parts["second"]!, 10),
  );

  // offset (ms) from UTC to tz at this instant
  const offsetMs = displayedUtc - guess;
  return new Date(guess - offsetMs);
}

/**
 * Parse an Arabic natural-language schedule string to a tz-aware Date.
 *
 * @param text   Raw Arabic string, e.g. "3 عصرا 18 أبريل"
 * @param tz     IANA timezone string, e.g. "Europe/Istanbul"
 * @param now    Override for current time (for testing)
 */
export function parseSchedule(text: string, tz: string, now?: Date): Date {
  if (!text || !text.trim()) throw new ScheduleParseError("empty schedule text");

  const currentNow = now ?? new Date();
  const norm = normalize(text);
  const normLower = norm.toLowerCase();

  // Extract time
  const { hour: rawHour, minute } = extractTime(norm);
  if (rawHour === null) {
    throw new ScheduleParseError(`no time found in: ${JSON.stringify(text)}`);
  }
  const hour = applyDaypart(rawHour, normLower);
  if (hour < 0 || hour > 23) {
    throw new ScheduleParseError(`invalid hour ${hour} in: ${JSON.stringify(text)}`);
  }

  // Priority 1: explicit month + day
  const { month, day } = extractMonthDay(norm);
  if (month !== null && day !== null) {
    // Use the year as seen in the target timezone
    const localNow = new Date(
      currentNow.toLocaleString("en-US", { timeZone: tz }),
    );
    const year = localNow.getFullYear();
    let candidate = zonedDate(year, month, day, hour, minute, tz);
    if (candidate.getTime() < currentNow.getTime()) {
      candidate = zonedDate(year + 1, month, day, hour, minute, tz);
    }
    return candidate;
  }

  // Priority 2: relative day
  const rel = extractRelativeDay(norm, currentNow);
  if (rel !== null) {
    // Convert the relative day to local date components in `tz`
    const relLocal = new Date(rel.toLocaleString("en-US", { timeZone: tz }));
    return zonedDate(
      relLocal.getFullYear(),
      relLocal.getMonth() + 1,
      relLocal.getDate(),
      hour,
      minute,
      tz,
    );
  }

  throw new ScheduleParseError(`could not determine date in: ${JSON.stringify(text)}`);
}
