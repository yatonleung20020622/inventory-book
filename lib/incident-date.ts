export type IncidentDatePrecision = "YEAR" | "YEAR_MONTH" | "DATE";

export type IncidentDateParts = {
  precision: IncidentDatePrecision;
  year: number;
  month?: number | null;
  day?: number | null;
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

/** Local calendar YYYY-MM-DD for "today". */
export function todayYmd(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function parseYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    return null;
  }
  return { year, month, day };
}

export function buildOccursOn(parts: IncidentDateParts): string {
  const { precision, year } = parts;
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error("Year is required.");
  }

  if (precision === "YEAR") {
    return `${year}-01-01`;
  }

  const month = parts.month ?? null;
  if (month == null || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Month is required for this date precision.");
  }

  if (precision === "YEAR_MONTH") {
    return `${year}-${pad2(month)}-01`;
  }

  const day = parts.day ?? null;
  if (
    day == null ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    throw new Error("A valid day is required for this date precision.");
  }

  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function assertFutureOccursOn(occursOn: string, now = new Date()) {
  const today = todayYmd(now);
  if (occursOn <= today) {
    throw new Error("Incident date must be in the future.");
  }
}

/** Whole calendar days from today until occursOn (0 if same day, negative if past). */
export function daysUntilOccursOn(occursOn: string, now = new Date()) {
  const target = parseYmd(occursOn);
  if (!target) return 0;
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const end = new Date(target.year, target.month - 1, target.day).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function splitWeeksAndDays(totalDays: number) {
  const safe = Math.max(0, totalDays);
  return {
    weeks: Math.floor(safe / 7),
    days: safe % 7,
  };
}

/** e.g. "3 weeks + 2 days", "1 week", "4 days". */
export function formatWeeksAndDays(totalDays: number) {
  if (totalDays < 0) return "Passed";
  const { weeks, days } = splitWeeksAndDays(totalDays);
  const weekPart =
    weeks === 0 ? null : weeks === 1 ? "1 week" : `${weeks} weeks`;
  const dayPart = days === 0 ? null : days === 1 ? "1 day" : `${days} days`;
  if (weekPart && dayPart) return `${weekPart} + ${dayPart}`;
  if (weekPart) return weekPart;
  if (dayPart) return dayPart;
  return "0 days";
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function formatIncidentDate(parts: IncidentDateParts) {
  const { precision, year } = parts;
  if (precision === "YEAR") return String(year);
  const month = parts.month;
  if (month == null) return String(year);
  if (precision === "YEAR_MONTH") return `${year}-${pad2(month)}`;
  const day = parts.day;
  if (day == null) return `${year}-${pad2(month)}`;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Compact stored precision + readable countdown target for partial dates. */
export function formatIncidentDateDetail(parts: IncidentDateParts & { occursOn: string }) {
  const target = parseYmd(parts.occursOn);
  const targetLabel = target
    ? `${MONTH_NAMES[target.month - 1]} ${target.day}, ${target.year}`
    : parts.occursOn;

  if (parts.precision === "YEAR") {
    return {
      summary: String(parts.year),
      detail: `Year only · countdown from ${targetLabel}`,
      precisionLabel: "Year",
    };
  }

  if (parts.precision === "YEAR_MONTH") {
    const monthName =
      parts.month != null ? MONTH_NAMES[parts.month - 1] : "Unknown";
    return {
      summary: `${monthName} ${parts.year}`,
      detail: `Year + month · countdown from ${targetLabel}`,
      precisionLabel: "Year + month",
    };
  }

  return {
    summary: targetLabel,
    detail: `Full date · ${parts.occursOn}`,
    precisionLabel: "Full date",
  };
}

export function normalizeIncidentDateInput(input: {
  precision: string;
  year: number;
  month?: number | null;
  day?: number | null;
}): IncidentDateParts & { occursOn: string } {
  if (
    input.precision !== "YEAR" &&
    input.precision !== "YEAR_MONTH" &&
    input.precision !== "DATE"
  ) {
    throw new Error("Choose year, year+month, or full date.");
  }

  const parts: IncidentDateParts = {
    precision: input.precision,
    year: input.year,
    month:
      input.precision === "YEAR"
        ? null
        : input.month == null || input.month === undefined
          ? null
          : Number(input.month),
    day:
      input.precision === "DATE"
        ? input.day == null || input.day === undefined
          ? null
          : Number(input.day)
        : null,
  };

  const occursOn = buildOccursOn(parts);
  assertFutureOccursOn(occursOn);
  return { ...parts, occursOn };
}
