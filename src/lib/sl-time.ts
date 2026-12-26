/**
 * Sri Lanka Standard Time (Asia/Colombo, UTC+05:30) utilities.
 * Central calendar for Daily Papers, streaks, inactivity, and answer release.
 *
 * Daily Papers may be completed on any calendar day (weekends optional).
 * Working days (Mon–Fri) are used only for streak / inactivity miss counting.
 * Weekends never count as missed days and never break streaks.
 */

const SL_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SL_TZ = "Asia/Colombo";

export function getSLDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  dateStr: string;
} {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: SL_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date); // YYYY-MM-DD

  const [y, m, d] = formatted.split("-").map(Number);
  return { year: y, month: m, day: d, dateStr: formatted };
}

export function getSLDateString(date: Date = new Date()): string {
  return getSLDateParts(date).dateStr;
}

export function getSLDisplayDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-LK", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: SL_TZ,
  });
}

/** Day of week in Asia/Colombo: 0=Sun … 6=Sat */
export function getSLWeekday(date: Date = new Date()): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: SL_TZ,
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[name] ?? 0;
}

export function isSLWorkingDay(date: Date = new Date()): boolean {
  const wd = getSLWeekday(date);
  return wd >= 1 && wd <= 5;
}

/** Build a Date representing noon SL on the given YYYY-MM-DD (stable for day math). */
export function slDateFromString(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0) - SL_OFFSET_MS);
}

export function addSLCalendarDays(date: Date, days: number): Date {
  const { year, month, day } = getSLDateParts(date);
  return new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0) - SL_OFFSET_MS);
}

/**
 * Returns the exact UTC Date for 12:00:00 AM (midnight) of the next
 * Sri Lanka calendar day (includes weekends).
 */
export function getNextSLMidnight(date: Date = new Date()): Date {
  const { year, month, day } = getSLDateParts(date);
  const utcNextMidnight = Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0);
  return new Date(utcNextMidnight - SL_OFFSET_MS);
}

/**
 * Next Daily Paper unlock time: 12:00 AM Asia/Colombo on the next working day.
 * Friday → Monday 00:00 SL. Sat/Sun → Monday 00:00 SL.
 */
export function getNextWorkingDayMidnight(date: Date = new Date()): Date {
  let cursor = addSLCalendarDays(date, 1);
  while (!isSLWorkingDay(cursor)) {
    cursor = addSLCalendarDays(cursor, 1);
  }
  const { year, month, day } = getSLDateParts(cursor);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - SL_OFFSET_MS);
}

/**
 * Answers unlock at 8:00 AM SL on the next calendar day (weekends included).
 * Example: Monday submit → Tuesday 08:00 SL.
 */
export function getNextSLDay8AM(date: Date = new Date()): Date {
  const { year, month, day } = getSLDateParts(date);
  const utcNext8AM = Date.UTC(year, month - 1, day + 1, 8, 0, 0, 0);
  return new Date(utcNext8AM - SL_OFFSET_MS);
}

/**
 * Eligible working-day streak: consecutive Mon–Fri completions ending today
 * or the previous working day. Weekend submissions are ignored and never
 * break the streak; only weekdays count toward inactivity misses.
 */
export function calculateWorkingDayStreak(
  attemptDates: string[],
  now: Date = new Date()
): number {
  // Ignore weekend attempt dates — optional completions only
  const dateSet = new Set(
    attemptDates.filter((d) => d && isSLWorkingDay(slDateFromString(d)))
  );
  if (dateSet.size === 0) return 0;

  const todayStr = getSLDateString(now);
  let cursor = now;

  // If today is a weekend, start from the most recent working day
  if (!isSLWorkingDay(cursor)) {
    while (!isSLWorkingDay(cursor)) {
      cursor = addSLCalendarDays(cursor, -1);
    }
  }

  const cursorStr = getSLDateString(cursor);
  const prevWorking = previousWorkingDay(cursor);
  const prevWorkingStr = getSLDateString(prevWorking);

  let start: Date;
  if (dateSet.has(cursorStr) && (cursorStr === todayStr || isSLWorkingDay(now))) {
    start = cursor;
  } else if (dateSet.has(prevWorkingStr)) {
    start = prevWorking;
  } else if (dateSet.has(cursorStr)) {
    start = cursor;
  } else {
    return 0;
  }

  let streak = 0;
  let check = start;
  while (true) {
    const checkStr = getSLDateString(check);
    if (!isSLWorkingDay(check)) {
      check = previousWorkingDay(check);
      continue;
    }
    if (dateSet.has(checkStr)) {
      streak += 1;
      check = previousWorkingDay(check);
    } else {
      break;
    }
  }
  return streak;
}

export function previousWorkingDay(date: Date): Date {
  let cursor = addSLCalendarDays(date, -1);
  while (!isSLWorkingDay(cursor)) {
    cursor = addSLCalendarDays(cursor, -1);
  }
  return cursor;
}

/** @deprecated Use calculateWorkingDayStreak — kept for compatibility */
export function calculateSLStreak(
  attemptDates: string[],
  now: Date = new Date()
): number {
  return calculateWorkingDayStreak(attemptDates, now);
}

/**
 * Count consecutive missed eligible working days (most recent first).
 * Does not count weekends, future dates, or today if today is still in progress
 * and the student already completed (caller filters activity).
 */
export function countConsecutiveMissedWorkingDays(
  activityDates: string[],
  accountCreatedAt?: string | null,
  now: Date = new Date()
): { missedCount: number; missedDates: string[] } {
  const dateSet = new Set(activityDates.filter(Boolean));
  const todayStr = getSLDateString(now);

  // If student completed today, streak of misses is 0
  if (dateSet.has(todayStr)) {
    return { missedCount: 0, missedDates: [] };
  }

  const createdSL = accountCreatedAt
    ? getSLDateString(new Date(accountCreatedAt))
    : null;

  const missedDates: string[] = [];
  // Start from yesterday (or last working day before today)
  let cursor = previousWorkingDay(now);

  // Walk backwards through working days until we hit a completion or account creation
  while (true) {
    const dStr = getSLDateString(cursor);
    if (createdSL && dStr < createdSL) break;
    if (dateSet.has(dStr)) break;
    missedDates.push(dStr);
    // Safety cap
    if (missedDates.length >= 60) break;
    cursor = previousWorkingDay(cursor);
  }

  return { missedCount: missedDates.length, missedDates };
}

/**
 * Checks whether a student missed the last N consecutive weekdays (Mon-Fri)
 * in Sri Lanka time without completing eligible Daily Paper activity.
 */
export function checkMissedThreeWeekdays(
  activityDates: string[],
  accountCreatedAt?: string | null,
  now: Date = new Date(),
  threshold = 3
): { missedThreeWeekdays: boolean; missedDates: string[]; missedCount: number } {
  const { missedCount, missedDates } = countConsecutiveMissedWorkingDays(
    activityDates,
    accountCreatedAt,
    now
  );
  const hit = missedCount >= threshold;
  return {
    missedThreeWeekdays: hit,
    missedDates: hit ? missedDates.slice(0, missedCount) : [],
    missedCount,
  };
}
