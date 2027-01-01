/**
 * Working-day / streak / inactivity unit checks (Asia/Colombo).
 * Run: node scripts/test-sl-time.mjs
 */
import assert from "node:assert/strict";

const SL_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getSLDateParts(date = new Date()) {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = formatted.split("-").map(Number);
  return { year: y, month: m, day: d, dateStr: formatted };
}

function getSLDateString(date = new Date()) {
  return getSLDateParts(date).dateStr;
}

function getSLWeekday(date = new Date()) {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    weekday: "short",
  }).format(date);
  return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[name];
}

function isSLWorkingDay(date = new Date()) {
  const wd = getSLWeekday(date);
  return wd >= 1 && wd <= 5;
}

function addSLCalendarDays(date, days) {
  const { year, month, day } = getSLDateParts(date);
  return new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0) - SL_OFFSET_MS);
}

function previousWorkingDay(date) {
  let cursor = addSLCalendarDays(date, -1);
  while (!isSLWorkingDay(cursor)) cursor = addSLCalendarDays(cursor, -1);
  return cursor;
}

function getNextWorkingDayMidnight(date = new Date()) {
  let cursor = addSLCalendarDays(date, 1);
  while (!isSLWorkingDay(cursor)) cursor = addSLCalendarDays(cursor, 1);
  const { year, month, day } = getSLDateParts(cursor);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - SL_OFFSET_MS);
}

function getNextSLDay8AM(date = new Date()) {
  const { year, month, day } = getSLDateParts(date);
  return new Date(Date.UTC(year, month - 1, day + 1, 8, 0, 0, 0) - SL_OFFSET_MS);
}

function calculateWorkingDayStreak(attemptDates, now = new Date()) {
  const dateSet = new Set(attemptDates.filter(Boolean));
  if (dateSet.size === 0) return 0;
  const todayStr = getSLDateString(now);
  let cursor = now;
  if (!isSLWorkingDay(cursor)) {
    while (!isSLWorkingDay(cursor)) cursor = addSLCalendarDays(cursor, -1);
  }
  const cursorStr = getSLDateString(cursor);
  const prevWorkingStr = getSLDateString(previousWorkingDay(cursor));
  let start;
  if (dateSet.has(cursorStr) && (cursorStr === todayStr || isSLWorkingDay(now))) {
    start = cursor;
  } else if (dateSet.has(prevWorkingStr)) {
    start = previousWorkingDay(cursor);
  } else if (dateSet.has(cursorStr)) {
    start = cursor;
  } else return 0;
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
    } else break;
  }
  return streak;
}

function countConsecutiveMissedWorkingDays(activityDates, accountCreatedAt, now = new Date()) {
  const dateSet = new Set(activityDates.filter(Boolean));
  const todayStr = getSLDateString(now);
  if (dateSet.has(todayStr)) return { missedCount: 0, missedDates: [] };
  const createdSL = accountCreatedAt ? getSLDateString(new Date(accountCreatedAt)) : null;
  const missedDates = [];
  let cursor = previousWorkingDay(now);
  while (true) {
    const dStr = getSLDateString(cursor);
    if (createdSL && dStr < createdSL) break;
    if (dateSet.has(dStr)) break;
    missedDates.push(dStr);
    if (missedDates.length >= 60) break;
    cursor = previousWorkingDay(cursor);
  }
  return { missedCount: missedDates.length, missedDates };
}

// Fixed reference: Friday 2026-03-20 10:00 SL
const friday = new Date("2026-03-20T10:00:00+05:30");
assert.equal(isSLWorkingDay(friday), true);
assert.equal(getSLDateString(friday), "2026-03-20");

const saturday = new Date("2026-03-21T10:00:00+05:30");
assert.equal(isSLWorkingDay(saturday), false);
const sunday = new Date("2026-03-22T10:00:00+05:30");
assert.equal(isSLWorkingDay(sunday), false);

// Friday submit → next paper unlocks Saturday 00:00 SL (weekends optional)
function getNextSLMidnight(date = new Date()) {
  const { year, month, day } = getSLDateParts(date);
  return new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0) - SL_OFFSET_MS);
}
const unlock = getNextSLMidnight(friday);
assert.equal(getSLDateString(unlock), "2026-03-21"); // Saturday
assert.equal(unlock.toISOString(), new Date("2026-03-20T18:30:00.000Z").toISOString());

// Working-day midnight still lands on Monday (used for miss calendar only)
const nextWd = getNextWorkingDayMidnight(friday);
assert.equal(getSLDateString(nextWd), "2026-03-23");

// Answer release: Friday → Saturday 08:00 SL (calendar day, includes weekend)
const ans = getNextSLDay8AM(friday);
assert.equal(getSLDateString(ans), "2026-03-21");
assert.equal(ans.getUTCHours(), 2); // 08:00 SL = 02:30 UTC... wait 8-5.5=2.5 → hour 2
assert.equal(ans.getUTCMinutes(), 30);

// Streak across weekend: Fri + Mon
const monday = new Date("2026-03-23T10:00:00+05:30");
assert.equal(
  calculateWorkingDayStreak(["2026-03-20", "2026-03-23"], monday),
  2
);

// Missed Fri Mon Tue = 3 when now is Wed with no activity
const wednesday = new Date("2026-03-25T10:00:00+05:30");
const miss = countConsecutiveMissedWorkingDays(
  ["2026-03-19"], // Thursday completed
  "2026-01-01T00:00:00+05:30",
  wednesday
);
assert.equal(miss.missedCount, 3); // Fri, Mon, Tue
assert.deepEqual(miss.missedDates, ["2026-03-24", "2026-03-23", "2026-03-20"]);

// Weekend does not count as missed
const mondayMiss = countConsecutiveMissedWorkingDays(
  ["2026-03-20"],
  "2026-01-01T00:00:00+05:30",
  monday
);
assert.equal(mondayMiss.missedCount, 0); // only Sat/Sun between Fri complete and Monday

console.log("All SL working-day / streak / inactivity checks passed.");
