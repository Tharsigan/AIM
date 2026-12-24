/**
 * Sri Lanka Standard Time (Asia/Colombo, UTC+05:30) utilities.
 * Used server-side for Daily MCQ Challenge calendar day resets (12:00 AM SL)
 * and answer unlock scheduling (8:00 AM SL the following calendar day).
 */

const SL_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function getSLDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  dateStr: string;
} {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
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
    timeZone: "Asia/Colombo",
  });
}

/**
 * Returns the exact UTC Date corresponding to 12:00:00 AM (midnight)
 * of the next Sri Lanka calendar day.
 */
export function getNextSLMidnight(date: Date = new Date()): Date {
  const { year, month, day } = getSLDateParts(date);
  const utcNextMidnight = Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0);
  return new Date(utcNextMidnight - SL_OFFSET_MS);
}

/**
 * Returns the exact UTC Date corresponding to 8:00:00 AM Sri Lanka time
 * on the calendar day immediately following `date`.
 * Example: Submitted Dec 24 (any time) -> unlocks Dec 25 at 08:00:00+05:30.
 */
export function getNextSLDay8AM(date: Date = new Date()): Date {
  const { year, month, day } = getSLDateParts(date);
  const utcNext8AM = Date.UTC(year, month - 1, day + 1, 8, 0, 0, 0);
  return new Date(utcNext8AM - SL_OFFSET_MS);
}

/**
 * Computes consecutive learning-day streak ending today or yesterday in SL time.
 */
export function calculateSLStreak(
  attemptDates: string[],
  now: Date = new Date()
): number {
  const dateSet = new Set(attemptDates.filter(Boolean));
  if (dateSet.size === 0) return 0;

  const { year, month, day } = getSLDateParts(now);
  const todayStr = getSLDateString(now);
  const yesterdayStr = getSLDateString(
    new Date(Date.UTC(year, month - 1, day - 1, 12, 0, 0) - SL_OFFSET_MS)
  );

  let startOffset = 0;
  if (dateSet.has(todayStr)) {
    startOffset = 0;
  } else if (dateSet.has(yesterdayStr)) {
    startOffset = 1;
  } else {
    return 0;
  }

  let streak = 0;
  while (true) {
    const checkDate = new Date(
      Date.UTC(year, month - 1, day - startOffset - streak, 12, 0, 0) - SL_OFFSET_MS
    );
    const checkStr = getSLDateString(checkDate);
    if (dateSet.has(checkStr)) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Checks whether a student missed the last 3 consecutive weekdays (Mon-Fri)
 * in Sri Lanka time without completing any Physics or Chemistry activity.
 * Weekends (Sat/Sun) are completely ignored.
 */
export function checkMissedThreeWeekdays(
  activityDates: string[],
  accountCreatedAt?: string | null,
  now: Date = new Date()
): { missedThreeWeekdays: boolean; missedDates: string[] } {
  const dateSet = new Set(activityDates.filter(Boolean));
  const todayStr = getSLDateString(now);

  // If the student already completed an activity today, no warning is needed
  if (dateSet.has(todayStr)) {
    return { missedThreeWeekdays: false, missedDates: [] };
  }

  const { year, month, day } = getSLDateParts(now);
  const lastThreeWeekdays: string[] = [];
  let offset = 1;

  while (lastThreeWeekdays.length < 3) {
    const d = new Date(
      Date.UTC(year, month - 1, day - offset, 12, 0, 0) - SL_OFFSET_MS
    );
    // Get day of week in Asia/Colombo (0 = Sun, 6 = Sat)
    const weekdayName = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Colombo",
      weekday: "short",
    }).format(d);

    if (weekdayName !== "Sat" && weekdayName !== "Sun") {
      lastThreeWeekdays.push(getSLDateString(d));
    }
    offset += 1;
  }

  // Do not warn brand-new students who registered after the oldest of those 3 weekdays
  if (accountCreatedAt) {
    const createdSL = getSLDateString(new Date(accountCreatedAt));
    const oldestMissed = lastThreeWeekdays[lastThreeWeekdays.length - 1];
    if (createdSL > oldestMissed) {
      return { missedThreeWeekdays: false, missedDates: [] };
    }
  }

  const missedAllThree = lastThreeWeekdays.every((dStr) => !dateSet.has(dStr));
  return {
    missedThreeWeekdays: missedAllThree,
    missedDates: missedAllThree ? lastThreeWeekdays : [],
  };
}
