// app/admin/attendance/page.jsx
"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Eye, RefreshCw, Search, X } from "lucide-react";
import { formatTime12 } from "@/Lib/time/timeFormat";
import { getTodayString } from "@/Lib/attendance/rules";

// ============================================================
// 1. SETTINGS
// ============================================================

const SIZES = {
  statPadding: "p-3",
  dialogWidth: "sm:max-w-2xl",
};

// Weekend days: 0 = Sunday ... 5 = Friday ... 6 = Saturday.
// Afghanistan's weekend is Friday. Change this list if your company differs.
const WEEKEND_DAYS = [5];

// Desktop column layouts (phones use compact rows)
const TODAY_DESKTOP_COLUMNS = "lg:grid-cols-[minmax(0,2fr)_110px_100px_100px_90px_110px_90px]";
const HISTORY_DESKTOP_COLUMNS = "lg:grid-cols-[120px_minmax(0,2fr)_110px_100px_100px_90px]";

const STYLES = {
  card: "rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm a-rise",
  stat: "rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md",
  input:
    "h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none transition-colors duration-200 hover:border-[var(--accent)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]",
  iconButton:
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors duration-200 hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95",
  tabGroup: "inline-flex shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1",
  tab: "h-7 rounded-md px-3 text-sm font-medium text-[var(--muted)] transition-colors duration-200 hover:text-[var(--foreground)]",
  tabActive:
    "h-7 rounded-md bg-[var(--accent-soft)] px-3 text-sm font-medium text-[var(--accent)] shadow-sm transition-colors duration-200",
  detailsButton:
    "a-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
  headerRow:
    "hidden items-center gap-2 border-b border-[var(--border)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)] lg:grid",
  row: "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border)] px-3 py-2.5 transition-colors duration-150 last:border-b-0 hover:bg-[var(--surface-soft)] a-rise",
  cellText: "text-sm text-[var(--foreground)]",
};

// Status names and colours
const STATUS_INFO = {
  present: { label: "On time", tone: "good" },
  working: { label: "Working", tone: "good" },
  late: { label: "Late", tone: "bad" },
  no_checkout: { label: "No check-out", tone: "bad" },
  absent: { label: "Absent", tone: "bad" },
  leave: { label: "On leave", tone: "neutral" },
  not_in: { label: "Not checked in", tone: "neutral" },
  off: { label: "Weekend", tone: "neutral" },
  future: { label: "Upcoming", tone: "neutral" },
};

const TONE_CLASSES = {
  good: "bg-[var(--accent-soft)] text-[var(--accent)]",
  bad: "bg-red-500/10 text-red-500",
  neutral: "bg-[var(--surface-soft)] text-[var(--muted)]",
};

const STATUS_FILTERS = [
  { value: "all", label: "All status" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
  { value: "leave", label: "On leave" },
];

// ============================================================
// 2. HELPERS
// ============================================================

// Loads the attendance data. If the server says no, throw an error
// so SWR puts the message in "error".
async function fetcher(url) {
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Could not load attendance.");
  }
  return data;
}

function pad(number) {
  return String(number).padStart(2, "0");
}

// "2026-12-03" for the browser's date (used only to set the first date on screen)
function getBrowserToday() {
  const now = new Date();
  return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
}

// "Wed, Dec 3" style label for a "2026-12-03" string
function formatDateLabel(dateText) {
  const parts = dateText.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// "December 2026" style label for a "2026-12" string
function formatMonthLabel(monthText) {
  const parts = monthText.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// True if the day is a weekend day (see WEEKEND_DAYS)
function isWeekend(dateText) {
  const parts = dateText.split("-").map(Number);
  const weekday = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
  return WEEKEND_DAYS.indexOf(weekday) !== -1;
}

// The day the admin added this employee, as "YYYY-MM-DD" in Afghanistan time.
// Returns "" if the employee has no createdAt (then nothing is hidden).
function getEmployeeStartDate(employee) {
  if (!employee.createdAt) return "";
  return getTodayString(new Date(employee.createdAt));
}

// True if this date is BEFORE the employee was added.
// Those days must not show in the attendance list.
function isBeforeEmployeeStart(employee, dateText) {
  const startDate = getEmployeeStartDate(employee);
  if (startDate === "") return false;
  return dateText < startDate;
}

// Date value from the database -> "9:02 AM"
function formatClock(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// 530 minutes -> "8h 50m"
function formatWorked(minutes) {
  const total = minutes || 0;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours + "h " + rest + "m";
}

// Employee -> "9:00 AM – 5:00 PM"
function formatShift(employee) {
  if (!employee.shiftStart || !employee.shiftEnd) return "—";
  return formatTime12(employee.shiftStart) + " – " + formatTime12(employee.shiftEnd);
}

// Works out what to show for one day of one employee
function getDayStatus(attendance, dateText, todayText) {
  if (attendance) {
    if (attendance.status === "absent") return "absent";
    if (attendance.status === "leave") return "leave";
    if (attendance.status === "late") return "late";
    if (!attendance.checkOut) {
      return dateText === todayText ? "working" : "no_checkout";
    }
    return "present";
  }

  // No record for this day
  if (dateText > todayText) return "future";
  if (isWeekend(dateText)) return "off";
  if (dateText === todayText) return "not_in";
  return "absent";
}

function countKey(list, key) {
  return list.filter((item) => item.statusKey === key).length;
}

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  const first = parts[0] ? parts[0][0] : "";
  const last = parts.length > 1 && parts[parts.length - 1] ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

// Search matches name, code, department, or position
function matchesSearch(employee, term) {
  if (!term) return true;
  const text = [
    employee.name || "",
    employee.employeeCode || "",
    employee.department || "",
    employee.position || "",
  ]
    .join(" ")
    .toLowerCase();
  return text.indexOf(term) !== -1;
}

// ============================================================
// 3. BUILD THE ROWS FROM REAL DATA
// ============================================================

// Makes a lookup: "employeeId|date" -> the attendance record
function buildLookup(records) {
  const lookup = {};
  for (const record of records) {
    lookup[record.employee + "|" + record.date] = record;
  }
  return lookup;
}

// One row = one employee on one date
function makeRow(employee, dateText, attendance, todayText) {
  return {
    key: employee._id + "|" + dateText,
    employee: employee,
    date: dateText,
    hasCheckIn: Boolean(attendance && attendance.checkIn),
    checkIn: attendance ? attendance.checkIn : null,
    checkOut: attendance ? attendance.checkOut : null,
    workedMinutes: attendance ? attendance.workedMinutes || 0 : 0,
    statusKey: getDayStatus(attendance, dateText, todayText),
  };
}

// Today tab: every employee who existed on the chosen date
function buildDayRows(employees, records, dateText, todayText) {
  const lookup = buildLookup(records);
  const rows = [];

  for (const employee of employees) {
    const attendance = lookup[employee._id + "|" + dateText];

    // Skip employees who were not added yet on this date.
    // If they do have a record that day, still show it.
    if (!attendance && isBeforeEmployeeStart(employee, dateText)) {
      continue;
    }

    rows.push(makeRow(employee, dateText, attendance, todayText));
  }
  return rows;
}

// History tab: one employee for every day from the day they were added
// until today. Weekends are skipped unless the employee has a record.
function buildEmployeeMonthRows(employee, lookup, monthText, todayText) {
  const parts = monthText.split("-").map(Number);
  const year = parts[0];
  const monthNumber = parts[1];
  const lastDay = new Date(year, monthNumber, 0).getDate();

  const rows = [];
  for (let day = 1; day <= lastDay; day++) {
    const dateText = monthText + "-" + pad(day);

    // Do not go into the future
    if (dateText > todayText) continue;

    const attendance = lookup[employee._id + "|" + dateText];

    // Do not show days before the employee was added
    if (!attendance && isBeforeEmployeeStart(employee, dateText)) continue;

    // Do not show weekends with no record
    if (!attendance && isWeekend(dateText)) continue;

    rows.push(makeRow(employee, dateText, attendance, todayText));
  }
  return rows;
}

// History tab: every employee, newest day first
function buildMonthRows(employees, records, monthText, todayText) {
  const lookup = buildLookup(records);
  let rows = [];
  for (const employee of employees) {
    const employeeRows = buildEmployeeMonthRows(employee, lookup, monthText, todayText);
    rows = rows.concat(employeeRows);
  }
  rows.sort((a, b) => b.date.localeCompare(a.date));
  return rows;
}

// ============================================================
// 4. SMALL COMPONENTS
// ============================================================

function StatusBadge({ statusKey }) {
  const info = STATUS_INFO[statusKey] || STATUS_INFO.not_in;
  return (
    <span
      className={
        "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium " +
        TONE_CLASSES[info.tone]
      }
    >
      {info.label}
    </span>
  );
}

function Avatar({ name }) {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent)]">
      {getInitials(name)}
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className={STYLES.stat + " " + SIZES.statPadding}>
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold text-[var(--foreground)]">{value}</p>
    </div>
  );
}

function DetailsButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className={STYLES.detailsButton}>
      <Eye size={14} />
      Details
    </button>
  );
}

// ============================================================
// 5. LIST ROWS
// ============================================================

// One employee on the Today view
function TodayRow({ row, onDetails }) {
  const employee = row.employee;

  return (
    <div className={STYLES.row + " " + TODAY_DESKTOP_COLUMNS}>
      {/* Name (phone and desktop) */}
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={employee.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--foreground)]">{employee.name}</p>
          <p className="truncate text-xs text-[var(--muted)]">
            {employee.employeeCode} · {employee.department}
          </p>
          <p className="text-xs text-[var(--muted)] lg:hidden">
            In {formatClock(row.checkIn)} · Out {formatClock(row.checkOut)} ·{" "}
            {formatWorked(row.workedMinutes)}
          </p>
        </div>
      </div>

      {/* Desktop only columns */}
      <div className={"hidden lg:block " + STYLES.cellText}>{formatShift(employee)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(row.checkIn)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(row.checkOut)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatWorked(row.workedMinutes)}</div>
      <div className="hidden lg:block">
        <StatusBadge statusKey={row.statusKey} />
      </div>
      <div className="hidden lg:block">
        <DetailsButton onClick={() => onDetails(employee)} />
      </div>

      {/* Phone only: status and button together */}
      <div className="flex items-center gap-2 lg:hidden">
        <StatusBadge statusKey={row.statusKey} />
        <DetailsButton onClick={() => onDetails(employee)} />
      </div>
    </div>
  );
}

// One employee on one day of the History view
function HistoryRow({ row, onDetails }) {
  const employee = row.employee;

  return (
    <div className={STYLES.row + " " + HISTORY_DESKTOP_COLUMNS}>
      {/* Desktop only: date */}
      <div className={"hidden lg:block " + STYLES.cellText}>{formatDateLabel(row.date)}</div>

      {/* Name (phone and desktop). Click the name to open the month details. */}
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => onDetails(employee)}
          className="max-w-full truncate text-left text-sm font-medium text-[var(--foreground)] hover:underline"
        >
          {employee.name}
        </button>
        <p className="truncate text-xs text-[var(--muted)] lg:hidden">
          {formatDateLabel(row.date)} · In {formatClock(row.checkIn)} · Out{" "}
          {formatClock(row.checkOut)} · {formatWorked(row.workedMinutes)}
        </p>
        <p className="hidden truncate text-xs text-[var(--muted)] lg:block">
          {employee.employeeCode}
        </p>
      </div>

      {/* Desktop only columns */}
      <div className="hidden lg:block">
        <StatusBadge statusKey={row.statusKey} />
      </div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(row.checkIn)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(row.checkOut)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatWorked(row.workedMinutes)}</div>

      {/* Phone only: status */}
      <div className="lg:hidden">
        <StatusBadge statusKey={row.statusKey} />
      </div>
    </div>
  );
}

// ============================================================
// 6. PAGE SECTIONS
// ============================================================

function TodayList({ rows, loading, onDetails }) {
  if (loading) {
    return <p className="p-6 text-center text-sm text-[var(--muted)]">Loading employees...</p>;
  }
  if (rows.length === 0) {
    return (
      <p className="p-6 text-center text-sm text-[var(--muted)]">No employees match this filter.</p>
    );
  }
  return (
    <div>
      {rows.map((row) => (
        <TodayRow key={row.key} row={row} onDetails={onDetails} />
      ))}
    </div>
  );
}

function HistoryList({ rows, loading, onDetails }) {
  if (loading) {
    return <p className="p-6 text-center text-sm text-[var(--muted)]">Loading employees...</p>;
  }
  if (rows.length === 0) {
    return (
      <p className="p-6 text-center text-sm text-[var(--muted)]">No records for this month.</p>
    );
  }
  return (
    <div>
      {rows.map((row) => (
        <HistoryRow key={row.key} row={row} onDetails={onDetails} />
      ))}
    </div>
  );
}

// ============================================================
// 7. DIALOG
// ============================================================

function DetailsDialog({ employee, month, rows, onClose }) {
  // Escape closes the popup
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const totalWorked = rows.reduce((sum, row) => sum + row.workedMinutes, 0);

  return (
    <div
      className="a-fade fixed inset-0 z-[600] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        className={
          "a-pop flex max-h-[85dvh] w-full flex-col rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-2xl " +
          SIZES.dialogWidth
        }
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] p-4">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-[var(--foreground)]">
              {employee.name}
            </p>
            <p className="truncate text-xs text-[var(--muted)]">
              {employee.employeeCode} · {employee.department} · {formatMonthLabel(month)}
            </p>
          </div>
          <button type="button" onClick={onClose} className={STYLES.iconButton} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Month summary */}
        <div className="grid shrink-0 grid-cols-3 gap-2 p-4 sm:grid-cols-6">
          <StatCard label="Days" value={rows.length} />
          <StatCard label="On time" value={countKey(rows, "present")} />
          <StatCard label="Late" value={countKey(rows, "late")} />
          <StatCard label="Absent" value={countKey(rows, "absent")} />
          <StatCard label="Leave" value={countKey(rows, "leave")} />
          <StatCard label="Worked" value={formatWorked(totalWorked)} />
        </div>

        {/* Day by day list */}
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-[var(--border)]">
          {rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">
              No records for this month.
            </p>
          ) : null}

          {rows.map((row) => (
            <div
              key={row.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border)] px-4 py-2.5 transition-colors duration-150 last:border-b-0 hover:bg-[var(--surface-soft)] sm:grid-cols-[130px_110px_100px_100px_90px]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--foreground)]">
                  {formatDateLabel(row.date)}
                </p>
                <p className="text-xs text-[var(--muted)] sm:hidden">
                  In {formatClock(row.checkIn)} · Out {formatClock(row.checkOut)} ·{" "}
                  {formatWorked(row.workedMinutes)}
                </p>
              </div>
              <div>
                <StatusBadge statusKey={row.statusKey} />
              </div>
              <div className={"hidden sm:block " + STYLES.cellText}>{formatClock(row.checkIn)}</div>
              <div className={"hidden sm:block " + STYLES.cellText}>
                {formatClock(row.checkOut)}
              </div>
              <div className={"hidden sm:block " + STYLES.cellText}>
                {formatWorked(row.workedMinutes)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 8. PAGE (state and data)
// ============================================================

export default function AdminAttendancePage() {
  const [tab, setTab] = useState("today");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [detailsEmployee, setDetailsEmployee] = useState(null);

  // Set the first date and month once the page opens in the browser
  useEffect(() => {
    const now = getBrowserToday();
    setDate(now);
    setMonth(now.slice(0, 7));
  }, []);

  // Load employees and records for the chosen month.
  // While the month is empty, nothing is loaded yet (null).
  const url = month ? "/api/admin/attendance?month=" + month : null;
  const { data, error, mutate } = useSWR(url, fetcher);

  // Real data from the server (empty until it arrives)
  const employees = data ? data.employees : [];
  const records = data ? data.records : [];
  const todayText = data ? data.today : "";

  // Today tab: only build rows when the chosen date is in the loaded month
  const dateMatchesMonth = Boolean(date) && date.slice(0, 7) === month;
  const todayAll =
    data && dateMatchesMonth ? buildDayRows(employees, records, date, todayText) : [];

  // History tab: every employee, every working day of the month
  const historyAll = data ? buildMonthRows(employees, records, month, todayText) : [];

  // Search and status filter
  const term = search.trim().toLowerCase();

  const visibleToday = todayAll.filter(
    (row) =>
      matchesSearch(row.employee, term) &&
      (statusFilter === "all" || row.statusKey === statusFilter)
  );

  const visibleHistory = historyAll.filter(
    (row) =>
      matchesSearch(row.employee, term) &&
      (statusFilter === "all" || row.statusKey === statusFilter)
  );

  // Stats cards
  const todayStats = [
    { label: "Employees", value: todayAll.length },
    {
      label: "Checked in",
      value: todayAll.filter((row) => row.hasCheckIn).length,
    },
    { label: "Late", value: countKey(todayAll, "late") },
    { label: "Absent", value: countKey(todayAll, "absent") },
    { label: "On leave", value: countKey(todayAll, "leave") },
  ];

  const totalWorked = historyAll.reduce((sum, row) => sum + row.workedMinutes, 0);

  const historyStats = [
    { label: "Records", value: historyAll.length },
    { label: "Late", value: countKey(historyAll, "late") },
    { label: "Absent", value: countKey(historyAll, "absent") },
    { label: "On leave", value: countKey(historyAll, "leave") },
    { label: "Worked total", value: formatWorked(totalWorked) },
  ];

  // Rows of the employee whose details popup is open
  const detailRows = detailsEmployee
    ? historyAll.filter((row) => row.employee._id === detailsEmployee._id)
    : [];

  const loading = !data && !error;
  const pageError = error ? error.message : "";

  // Switch tabs. Going back to Today makes the month match the chosen date.
  function chooseTab(name) {
    setTab(name);
    if (name === "today" && date) {
      setMonth(date.slice(0, 7));
    }
  }

  // Picking a date in Today also moves the month
  function changeDate(value) {
    setDate(value);
    if (value) {
      setMonth(value.slice(0, 7));
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Page title */}
      <div className="shrink-0">
        <h1 className="a-title text-xl font-semibold">Attendance</h1>
        <p className="text-sm text-[var(--muted)]">
          Daily schedule and monthly history for every employee.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-2 lg:flex-row lg:items-center">
        <div className={STYLES.tabGroup}>
          <button
            type="button"
            aria-pressed={tab === "today"}
            onClick={() => chooseTab("today")}
            className={tab === "today" ? STYLES.tabActive : STYLES.tab}
          >
            Today
          </button>
          <button
            type="button"
            aria-pressed={tab === "history"}
            onClick={() => chooseTab("history")}
            className={tab === "history" ? STYLES.tabActive : STYLES.tab}
          >
            History
          </button>
        </div>

        {tab === "today" ? (
          <input
            type="date"
            value={date}
            onChange={(event) => changeDate(event.target.value)}
            className={STYLES.input}
            aria-label="Pick a date"
          />
        ) : (
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className={STYLES.input}
            aria-label="Pick a month"
          />
        )}

        <div className="relative min-w-0 flex-1 lg:max-w-xs">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            id="attendance-search"
            type="search"
            placeholder="Search name, code, department"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={STYLES.input + " w-full pl-9"}
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={STYLES.input}
            aria-label="Filter by status"
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => mutate()}
            className={STYLES.iconButton}
            aria-label="Refresh"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid shrink-0 grid-cols-3 gap-2 sm:grid-cols-5">
        {(tab === "today" ? todayStats : historyStats).map((item) => (
          <StatCard key={item.label} label={item.label} value={item.value} />
        ))}
      </div>

      {/* List */}
      <div className={STYLES.card + " flex min-h-0 flex-1 flex-col overflow-hidden"}>
        {tab === "today" ? (
          <div className={STYLES.headerRow + " " + TODAY_DESKTOP_COLUMNS}>
            <span>Employee</span>
            <span>Shift</span>
            <span>Check in</span>
            <span>Check out</span>
            <span>Worked</span>
            <span>Status</span>
            <span></span>
          </div>
        ) : (
          <div className={STYLES.headerRow + " " + HISTORY_DESKTOP_COLUMNS}>
            <span>Date</span>
            <span>Employee</span>
            <span>Status</span>
            <span>Check in</span>
            <span>Check out</span>
            <span>Worked</span>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {pageError ? (
            <div className="m-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
              {pageError}
            </div>
          ) : null}

          {tab === "today" ? (
            <TodayList rows={visibleToday} loading={loading} onDetails={setDetailsEmployee} />
          ) : (
            <HistoryList rows={visibleHistory} loading={loading} onDetails={setDetailsEmployee} />
          )}
        </div>

        <div className="shrink-0 border-t border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)]">
          {tab === "today"
            ? "Showing " + visibleToday.length + " of " + todayAll.length + " employees"
            : "Showing " + visibleHistory.length + " of " + historyAll.length + " records"}
        </div>
      </div>

      {detailsEmployee ? (
        <DetailsDialog
          employee={detailsEmployee}
          month={month}
          rows={detailRows}
          onClose={() => setDetailsEmployee(null)}
        />
      ) : null}
    </div>
  );
}
