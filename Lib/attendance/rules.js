// Lib/attendance/rules.js

// Afghanistan time zone (UTC+4:30).
// Every attendance rule uses this one zone, so the date and time
// do not depend on the time zone of the computer running the code.
export const TIME_ZONE = "Asia/Kabul";

// Check-in deadline in Afghanistan time (24-hour "HH:mm")
export const CHECK_IN_DEADLINE = "08:30";

// Returns today's date as "YYYY-MM-DD" in Afghanistan time
export function getTodayString(now) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

// Returns the current time as "HH:mm" in Afghanistan time, for example "09:15"
export function getNowTimeString(now) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return formatter.format(now);
}

// Changes "HH:mm" into minutes since midnight. "09:15" becomes 555.
export function toMinutes(timeText) {
  const parts = timeText.split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  return hours * 60 + minutes;
}

// Minutes from start time to end time (both "HH:mm")
export function minutesBetween(start, end) {
  return toMinutes(end) - toMinutes(start);
}

// True if the check-in is after shift start plus grace.
// Shift 09:00 with grace 15: 09:15 is on time, 09:16 is late.
export function isLate(checkInTime, shiftStart, graceMinutes) {
  const checkInMinutes = toMinutes(checkInTime);
  const shiftMinutes = toMinutes(shiftStart);
  const lateAfter = shiftMinutes + Number(graceMinutes);
  return checkInMinutes > lateAfter;
}

// True if the current Afghanistan time is after the check-in deadline
export function isPastCheckInDeadline(now) {
  return getNowTimeString(now) > CHECK_IN_DEADLINE;
}

// True if two dates fall on the same day in Afghanistan time
export function timeOnSameDay(dateA, dateB) {
  return getTodayString(dateA) === getTodayString(dateB);
}
