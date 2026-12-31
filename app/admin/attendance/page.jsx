// app/admin/attendance/page.jsx
"use client";

import { useEffect, useState } from "react";
import { Eye, RefreshCw, Search, X } from "lucide-react";
import { formatTime12 } from "@/Lib/time/timeFormat";
import {
  getDemoRecordsForEmployee,
  getDemoRecordsForMonth,
  getDemoRowsForDay,
} from "@/Lib/attendance/demoAttendance";

// ============================================================
// 1. SETTINGS
// ============================================================

const SIZES = {
  statPadding: "p-3",
  dialogWidth: "sm:max-w-2xl",
};

// Desktop column layouts (phones use compact rows)
const TODAY_DESKTOP_COLUMNS = "lg:grid-cols-[minmax(0,2fr)_110px_100px_100px_90px_110px_90px]";
const HISTORY_DESKTOP_COLUMNS = "lg:grid-cols-[120px_minmax(0,2fr)_110px_100px_100px_90px]";

const STYLES = {
  card: "rounded-xl border border-[var(--border)] bg-[var(--surface)]",
  input:
    "h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)]",
  iconButton:
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]",
  tabGroup: "inline-flex shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1",
  tab: "h-7 rounded-md px-3 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]",
  tabActive: "h-7 rounded-md bg-[var(--accent-soft)] px-3 text-sm font-medium text-[var(--accent)]",
  detailsButton:
    "a-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
  headerRow:
    "hidden items-center gap-2 border-b border-[var(--border)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)] lg:grid",
  row: "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border)] px-3 py-2.5 last:border-b-0",
  cellText: "text-sm text-[var(--foreground)]",
};

// Status names and colors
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
  bad: "bg-red-500/10 text-red-600 dark:text-red-400",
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

function pad(number) {
  return String(number).padStart(2, "0");
}

// "2025-12-03" for today, in the browser's local time
function getTodayText() {
  const now = new Date();
  return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
}

// "Wed, Dec 3" style label for a "2025-12-03" string
function formatDateLabel(dateText) {
  if (!dateText) return "";
  const parts = dateText.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// "December 2025" style label for a "2025-12" string
function formatMonthLabel(monthText) {
  if (!monthText) return "";
  const parts = monthText.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// 0 = Sunday ... 6 = Saturday
function getWeekday(dateText) {
  const parts = dateText.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
}

// Date value -> "9:02 AM"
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
  const weekday = getWeekday(dateText);
  if (weekday === 0 || weekday === 6) return "off";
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

// Loads the real employee list from the admin API
async function fetchEmployees() {
  const response = await fetch("/api/admin/employees", { cache: "no-store" });

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    const message =
      data && data.message ? data.message : "Could not load employees (" + response.status + ").";
    throw new Error(message);
  }
  return data.employees;
}

// ============================================================
// 3. SMALL COMPONENTS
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

function DemoTag({ show }) {
  if (!show) return null;
  return (
    <span className="ml-2 rounded border border-[var(--border)] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase text-[var(--muted)]">
      Demo
    </span>
  );
}

function StatCard({ label, value }) {
  return (
    <div className={STYLES.card + " " + SIZES.statPadding}>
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
// 4. LIST ROWS
// ============================================================

// One employee on the Today view
function TodayRow({ row, onDetails }) {
  const employee = row.employee;
  const attendance = row.attendance;
  const checkIn = attendance ? attendance.checkIn : null;
  const checkOut = attendance ? attendance.checkOut : null;
  const worked = attendance ? attendance.workedMinutes : 0;
  const isDemo = attendance ? attendance.isDemo : false;

  return (
    <div className={STYLES.row + " " + TODAY_DESKTOP_COLUMNS}>
      {/* Name (phone and desktop) */}
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={employee.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--foreground)]">
            {employee.name}
            <DemoTag show={isDemo} />
          </p>
          <p className="truncate text-xs text-[var(--muted)]">
            {employee.employeeCode} · {employee.department}
          </p>
          <p className="text-xs text-[var(--muted)] lg:hidden">
            In {formatClock(checkIn)} · Out {formatClock(checkOut)} · {formatWorked(worked)}
          </p>
        </div>
      </div>

      {/* Desktop only columns */}
      <div className={"hidden lg:block " + STYLES.cellText}>{formatShift(employee)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(checkIn)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(checkOut)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatWorked(worked)}</div>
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

// One attendance record on the History view
function HistoryRow({ record, onDetails }) {
  const employee = record.employee || {};
  const employeeName = employee.name || "Removed employee";

  return (
    <div className={STYLES.row + " " + HISTORY_DESKTOP_COLUMNS}>
      {/* Desktop only: date */}
      <div className={"hidden lg:block " + STYLES.cellText}>{formatDateLabel(record.date)}</div>

      {/* Name (phone and desktop). Click the name to open details. */}
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => onDetails(employee)}
          className="max-w-full truncate text-left text-sm font-medium text-[var(--foreground)] hover:underline"
        >
          {employeeName}
        </button>
        <DemoTag show={record.isDemo} />
        <p className="truncate text-xs text-[var(--muted)] lg:hidden">
          {formatDateLabel(record.date)} · In {formatClock(record.checkIn)} · Out{" "}
          {formatClock(record.checkOut)} · {formatWorked(record.workedMinutes)}
        </p>
        <p className="hidden truncate text-xs text-[var(--muted)] lg:block">
          {employee.employeeCode || ""}
        </p>
      </div>

      {/* Desktop only columns */}
      <div className="hidden lg:block">
        <StatusBadge statusKey={record.statusKey} />
      </div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(record.checkIn)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>{formatClock(record.checkOut)}</div>
      <div className={"hidden lg:block " + STYLES.cellText}>
        {formatWorked(record.workedMinutes)}
      </div>

      {/* Phone only: status */}
      <div className="lg:hidden">
        <StatusBadge statusKey={record.statusKey} />
      </div>
    </div>
  );
}

// ============================================================
// 5. PAGE SECTIONS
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
        <TodayRow key={row.employee._id} row={row} onDetails={onDetails} />
      ))}
    </div>
  );
}

function HistoryList({ records, loading, onDetails }) {
  if (loading) {
    return <p className="p-6 text-center text-sm text-[var(--muted)]">Loading employees...</p>;
  }
  if (records.length === 0) {
    return (
      <p className="p-6 text-center text-sm text-[var(--muted)]">No records for this month.</p>
    );
  }
  return (
    <div>
      {records.map((record) => (
        <HistoryRow key={record._id} record={record} onDetails={onDetails} />
      ))}
    </div>
  );
}

// ============================================================
// 6. DIALOG
// ============================================================

// Popup with one employee's whole month, day by day
function DetailsDialog({ employee, month, todayText, onClose }) {
  // Escape closes the popup
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const records = getDemoRecordsForEmployee(employee, month, todayText);

  const rows = records.map((record) => ({
    ...record,
    statusKey: getDayStatus(record, record.date, todayText),
  }));

  const totalWorked = rows.reduce((sum, row) => sum + (row.workedMinutes || 0), 0);

  return (
    <div
      className="fixed inset-0 z-[600] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
        className={
          "flex max-h-[85dvh] w-full flex-col rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] sm:rounded-2xl " +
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
              key={row._id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border)] px-4 py-2.5 last:border-b-0 sm:grid-cols-[130px_110px_100px_100px_90px]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--foreground)]">
                  {formatDateLabel(row.date)}
                  <DemoTag show={row.isDemo} />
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
// 7. PAGE (state and data)
// ============================================================

export default function AdminAttendancePage() {
  const [tab, setTab] = useState("today");
  const [todayText, setTodayText] = useState("");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [detailsEmployee, setDetailsEmployee] = useState(null);

  // Set today's date and this month once the page loads in the browser
  useEffect(() => {
    const now = getTodayText();
    setTodayText(now);
    setDate(now);
    setMonth(now.slice(0, 7));
  }, []);

  // Load the real employee list
  useEffect(() => {
    let cancelled = false;

    async function loadEmployees() {
      setLoading(true);
      setPageError("");
      try {
        const list = await fetchEmployees();
        if (!cancelled) setEmployees(list);
      } catch (error) {
        if (!cancelled) setPageError(error.message);
      }
      if (!cancelled) setLoading(false);
    }

    loadEmployees();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Demo attendance is made here in the browser (no database)
  const ready = Boolean(date && todayText);
  const dayRows = ready ? getDemoRowsForDay(employees, date, todayText) : [];
  const monthRecords = ready && month ? getDemoRecordsForMonth(employees, month, todayText) : [];

  // Add the status to each row so the list and stats can use it
  const todayAll = dayRows.map((row) => ({
    ...row,
    statusKey: getDayStatus(row.attendance, date, todayText),
  }));

  const historyAll = monthRecords.map((record) => ({
    ...record,
    statusKey: getDayStatus(record, record.date, todayText),
  }));

  // Apply the search and status filter
  const term = search.trim().toLowerCase();

  const visibleToday = todayAll.filter(
    (row) =>
      matchesSearch(row.employee, term) &&
      (statusFilter === "all" || row.statusKey === statusFilter)
  );

  const visibleHistory = historyAll.filter(
    (record) =>
      matchesSearch(record.employee || {}, term) &&
      (statusFilter === "all" || record.statusKey === statusFilter)
  );

  // Stats cards
  const todayStats = [
    { label: "Employees", value: todayAll.length },
    {
      label: "Checked in",
      value: todayAll.filter((row) => row.attendance && row.attendance.checkIn).length,
    },
    { label: "Late", value: countKey(todayAll, "late") },
    { label: "Absent", value: countKey(todayAll, "absent") },
    { label: "On leave", value: countKey(todayAll, "leave") },
  ];

  const totalWorked = historyAll.reduce((sum, record) => sum + (record.workedMinutes || 0), 0);

  const historyStats = [
    { label: "Records", value: historyAll.length },
    { label: "Late", value: countKey(historyAll, "late") },
    { label: "Absent", value: countKey(historyAll, "absent") },
    { label: "On leave", value: countKey(historyAll, "leave") },
    { label: "Worked total", value: formatWorked(totalWorked) },
  ];

  // The details popup uses the month of the selected day (Today view)
  // or the chosen month (History view)
  const detailMonth = tab === "today" ? date.slice(0, 7) : month;

  function openDetails(employee) {
    setDetailsEmployee(employee);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Page title */}
      <div className="shrink-0">
        <h1 className="a-title text-xl font-semibold">Attendance</h1>
        <p className="text-sm text-[var(--muted)]">
          Daily schedule and monthly history for every employee. Demo data is made in the browser
          and is not saved.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-2 lg:flex-row lg:items-center">
        <div className={STYLES.tabGroup}>
          <button
            type="button"
            aria-pressed={tab === "today"}
            onClick={() => setTab("today")}
            className={tab === "today" ? STYLES.tabActive : STYLES.tab}
          >
            Today
          </button>
          <button
            type="button"
            aria-pressed={tab === "history"}
            onClick={() => setTab("history")}
            className={tab === "history" ? STYLES.tabActive : STYLES.tab}
          >
            History
          </button>
        </div>

        {tab === "today" ? (
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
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
            onClick={() => setReloadKey((key) => key + 1)}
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
            <div className="m-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
              {pageError}
            </div>
          ) : null}

          {tab === "today" ? (
            <TodayList rows={visibleToday} loading={loading} onDetails={openDetails} />
          ) : (
            <HistoryList records={visibleHistory} loading={loading} onDetails={openDetails} />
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
          month={detailMonth}
          todayText={todayText}
          onClose={() => setDetailsEmployee(null)}
        />
      ) : null}
    </div>
  );
}
