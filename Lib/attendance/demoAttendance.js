// Lib/attendance/demoAttendance.js
// Demo attendance is made in the browser. Nothing is saved to the database.
// The same employee + the same date always gives the same demo day,
// so the numbers do not change when you reload the page.

// ============================================================
// 1. SETTINGS
// ============================================================

// Months (1 = January ... 12 = December) that get demo data
const DEMO_MONTHS = [11, 12];
const LEAVE_NOTES = ["Sick leave", "Casual leave", "Annual leave"];

// ============================================================
// 2. HELPERS
// ============================================================

function pad(number) {
  return String(number).padStart(2, "0");
}

// Turns a text into a number. The same text always gives the same number.
function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = hash ^ text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Makes a function that returns numbers between 0 and 1.
// Same seed gives the same sequence of numbers.
function createRandom(seed) {
  let state = seed;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Whole number from min to max (both included)
function randomBetween(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// "2025-12-03" + "09:00" -> a Date at 9:00 AM on that day
function toTimeOnDate(dateText, timeText) {
  const d = dateText.split("-").map(Number);
  const t = timeText.split(":").map(Number);
  return new Date(d[0], d[1] - 1, d[2], t[0], t[1], 0, 0);
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

// All past weekdays (Monday to Friday, before today) of one month
function getPastWeekdays(monthText, todayText) {
  const parts = monthText.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const lastDay = new Date(year, month, 0).getDate();

  const dates = [];
  for (let day = 1; day <= lastDay; day++) {
    const dateText = year + "-" + pad(month) + "-" + pad(day);
    const weekday = new Date(year, month - 1, day).getDay(); // 0 = Sun, 6 = Sat
    if (weekday === 0 || weekday === 6) continue;
    if (dateText >= todayText) continue;
    dates.push(dateText);
  }
  return dates;
}

// Only the demo months get data
function isDemoMonth(monthText) {
  const month = Number(monthText.split("-")[1]);
  return DEMO_MONTHS.indexOf(month) !== -1;
}

// Makes one demo day for one employee
function makeDemoDay(employee, dateText) {
  // Random numbers for this employee on this day (always the same)
  const rand = createRandom(hashText(employee.employeeCode + "|" + dateText));

  const base = {
    _id: employee._id + "|" + dateText,
    employee: {
      _id: employee._id,
      name: employee.name,
      employeeCode: employee.employeeCode,
      department: employee.department,
      position: employee.position,
    },
    date: dateText,
    checkIn: null,
    checkOut: null,
    workedMinutes: 0,
    leaveNote: "",
    isDemo: true,
  };

  const roll = rand() * 100;

  // About 3% absent
  if (roll < 3) {
    return { ...base, status: "absent" };
  }

  // About 5% leave
  if (roll < 8) {
    return {
      ...base,
      status: "leave",
      leaveNote: LEAVE_NOTES[randomBetween(rand, 0, LEAVE_NOTES.length - 1)],
    };
  }

  // Worked day
  const grace = Number(employee.graceMinutes) || 0;
  const shiftStart = employee.shiftStart || "09:00";
  const shiftEnd = employee.shiftEnd || "17:00";

  // About 12% late: arrives after shift start + grace
  const isLate = rand() * 100 < 12;
  const startTime = toTimeOnDate(dateText, shiftStart);

  let checkIn;
  if (isLate) {
    checkIn = addMinutes(startTime, grace + randomBetween(rand, 5, 60));
  } else {
    checkIn = addMinutes(startTime, -randomBetween(rand, 0, 10));
  }

  // Check out: a little before to an hour after shift end
  const checkOut = addMinutes(toTimeOnDate(dateText, shiftEnd), randomBetween(rand, -15, 60));
  const workedMinutes = Math.round((checkOut - checkIn) / 60000);

  return {
    ...base,
    status: isLate ? "late" : "present",
    checkIn: checkIn,
    checkOut: checkOut,
    workedMinutes: workedMinutes,
  };
}

// ============================================================
// 3. PUBLIC FUNCTIONS (used by the admin attendance page)
// ============================================================

// Demo records for ONE employee, for ONE month, oldest day first
export function getDemoRecordsForEmployee(employee, monthText, todayText) {
  if (!monthText || !todayText || !isDemoMonth(monthText)) return [];
  const dates = getPastWeekdays(monthText, todayText);
  return dates.map((dateText) => makeDemoDay(employee, dateText));
}

// Demo records for ALL employees, for ONE month, newest day first
export function getDemoRecordsForMonth(employees, monthText, todayText) {
  const records = [];
  for (const employee of employees) {
    const list = getDemoRecordsForEmployee(employee, monthText, todayText);
    for (const record of list) {
      records.push(record);
    }
  }

  // Sort by date, newest first
  records.sort((a, b) => {
    if (a.date === b.date) return 0;
    return a.date < b.date ? 1 : -1;
  });
  return records;
}

// One row per employee for ONE date: { employee, attendance } (attendance can be null)
export function getDemoRowsForDay(employees, dateText, todayText) {
  const monthText = dateText.slice(0, 7);
  const records = getDemoRecordsForMonth(employees, monthText, todayText);

  return employees.map((employee) => {
    let found = null;
    for (const record of records) {
      if (record.date === dateText && record.employee._id === employee._id) {
        found = record;
      }
    }
    return { employee: employee, attendance: found };
  });
}
