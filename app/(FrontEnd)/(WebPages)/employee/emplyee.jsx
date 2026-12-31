// app/(FrontEnd)/(WebPages)/employee/page.jsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Clock, IdCard, Loader2, LogIn, LogOut, Mail } from "lucide-react";
import ThemeToggle from "@/Lib/theme/ThemeToggle";
import { formatTime12 } from "@/Lib/time/timeFormat";
import LeaveCard from "@/Lib/leave/LeaveCard";

// ============================================================
// 1. HELPERS
// ============================================================

// "Ahmad Karimi" -> "AK"
function getInitials(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => (part[0] ? part[0].toUpperCase() : ""))
      .join("") || "?"
  );
}

// Date value -> "1:41 PM"
function formatClock(value) {
  if (!value) return "-";
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// 485 minutes -> "8h 5m"
function formatWorked(minutes) {
  const total = minutes || 0;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours + "h " + rest + "m";
}

// Gets the logged-in employee. Returns null if not logged in.
async function fetchMe() {
  const res = await fetch("/api/admin/employees/me", { cache: "no-store" });
  if (!res.ok) return null;
  const data = await res.json();
  return data.employee;
}

// Gets today's attendance. Returns null if there is none yet.
async function fetchToday() {
  const res = await fetch("/api/admin/employees/attendance/today", {
    cache: "no-store",
  });
  const data = await res.json();
  return res.ok && data.success ? data.attendance : null;
}

// Gets today's leave request. Returns null if there is none.
async function fetchLeave() {
  const res = await fetch("/api/admin/employees/leave", {
    cache: "no-store",
  });
  const data = await res.json();
  return res.ok && data.success ? data.leave : null;
}

// ============================================================
// 2. PAGE
// ============================================================

export default function EmployeeDashboardPage() {
  const router = useRouter();

  // Data from the server
  const [employee, setEmployee] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [leave, setLeave] = useState(null);

  // Screen state
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // Loads today's attendance and leave again
  async function reloadToday() {
    try {
      const attendanceData = await fetchToday();
      const leaveData = await fetchLeave();
      setAttendance(attendanceData);
      setLeave(leaveData);
    } catch (error) {
      // If the network fails, keep the old values on screen
    }
  }

  // 1. When the page opens: check the login, then load today's info
  useEffect(() => {
    async function startPage() {
      try {
        const me = await fetchMe();

        if (!me) {
          router.replace("/login");
          return;
        }

        setEmployee(me);
        await reloadToday();
      } catch (error) {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    startPage();
  }, [router]);

  // 2. Every 20 seconds, reload attendance and leave
  useEffect(() => {
    const timer = setInterval(() => {
      reloadToday();
    }, 20000);

    // Stop the timer when the page closes
    return () => clearInterval(timer);
  }, []);

  // 3. Check in or check out. kind is "check-in" or "check-out".
  async function handleAttendance(kind) {
    setBusy(true);
    setMessage("");

    try {
      const res = await fetch("/api/admin/employees/attendance/" + kind, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setMessage(data.message || "Something went wrong.");
        return;
      }

      setAttendance(data.attendance);
    } catch (error) {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // 4. Logout: delete the cookie, then go to the login page
  async function handleLogout() {
    await fetch("/api/admin/employees/logout", { method: "POST" });
    router.replace("/login");
  }

  // While loading, show a spinner
  if (loading) {
    return (
      <div className="admin-root flex min-h-dvh items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[var(--muted)]" />
      </div>
    );
  }

  if (!employee) {
    return null;
  }

  // ----------------------------------------------------------
  // 5. Decide today's state. Only ONE state is true.
  // The first matching "if" wins.
  // ----------------------------------------------------------
  let dayState = "ready";

  if (attendance && attendance.status === "leave") {
    dayState = "leave";
  } else if (attendance && attendance.checkOut) {
    dayState = "done";
  } else if (attendance && attendance.checkIn) {
    dayState = "working";
  } else if (leave && leave.status === "approved") {
    dayState = "leave";
  } else if (leave && leave.status === "pending") {
    dayState = "pending";
  } else if (leave && leave.status === "rejected") {
    dayState = "rejected";
  }
  // ----------------------------------------------------------
  // 6. Text for the Today card, based on the state
  // ----------------------------------------------------------
  let headline = "Not checked in";
  let detail = "Press the button when you arrive.";

  if (dayState === "leave") {
    headline = "On leave";
    detail = "Your leave for today is approved.";
  } else if (dayState === "working") {
    headline = "Working";
    detail = "Checked in at " + formatClock(attendance.checkIn);
  } else if (dayState === "done") {
    headline = "Done for today";
    detail = "In " + formatClock(attendance.checkIn) + " · Out " + formatClock(attendance.checkOut);
  } else if (dayState === "pending") {
    headline = "Leave request sent";
    detail = "Waiting for admin answer. Check in is disabled until then.";
  } else if (dayState === "rejected") {
    headline = "Not checked in";
    detail = "Your leave was not approved. Please come to the office.";
  }

  // ----------------------------------------------------------
  // 7. Which buttons to show
  // ----------------------------------------------------------
  // Check in: shown when not checked in yet
  const showCheckIn = dayState === "ready" || dayState === "rejected" || dayState === "pending";

  // Check in is greyed out while the leave request waits
  const checkInDisabled = dayState === "pending";

  // Check out: shown only while working
  const showCheckOut = dayState === "working";

  // Late label
  const isLateToday = Boolean(attendance) && attendance.status === "late";

  return (
    <div className="admin-root min-h-dvh">
      {/* Top bar */}
      <header className="flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
            {getInitials(employee.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{employee.name}</p>
            <p className="truncate text-xs text-[var(--muted)]">{employee.employeeCode}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            className="a-btn inline-flex items-center gap-1.5 px-3 py-2 text-sm"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:p-6">
        <div>
          <p className="a-muted text-sm">Welcome back,</p>
          <h1 className="a-title text-2xl">{employee.name}</h1>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Today card */}
          <section className="a-card p-5">
            <div className="flex items-center gap-2 text-[var(--muted)]">
              <Clock size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider">Today</span>
            </div>

            <p className="mt-3 text-xl font-semibold">{headline}</p>

            <p className="a-muted mt-1 text-sm">
              {detail}
              {isLateToday ? <span className="ml-2 font-semibold text-red-500">Late</span> : null}
            </p>

            {dayState === "done" ? (
              <p className="mt-2 text-sm">
                Worked:{" "}
                <span className="font-semibold">{formatWorked(attendance.workedMinutes)}</span>
              </p>
            ) : null}

            {/* Check in button */}
            {showCheckIn ? (
              <button
                type="button"
                onClick={() => handleAttendance("check-in")}
                disabled={busy || checkInDisabled}
                className="a-btn mt-4 inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogIn size={16} />
                {busy ? "Please wait..." : "Check in"}
              </button>
            ) : null}

            {/* Check out button */}
            {showCheckOut ? (
              <button
                type="button"
                onClick={() => handleAttendance("check-out")}
                disabled={busy}
                className="a-btn mt-4 inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={16} />
                {busy ? "Please wait..." : "Check out"}
              </button>
            ) : null}

            {message ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500"
              >
                {message}
              </p>
            ) : null}
          </section>

          {/* Shift card */}
          <section className="a-card p-5">
            <div className="flex items-center gap-2 text-[var(--muted)]">
              <Clock size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider">Your shift</span>
            </div>
            <p className="mt-3 text-xl font-semibold">
              {formatTime12(employee.shiftStart)} – {formatTime12(employee.shiftEnd)}
            </p>
            <p className="a-muted mt-1 text-sm">
              Grace period: {employee.graceMinutes} minutes after shift start.
            </p>
          </section>
        </div>

        {/* Leave card: request, confirm, and status */}
        <LeaveCard employee={employee} dayState={dayState} onSent={reloadToday} />

        {/* Profile */}
        <section className="a-card p-5">
          <h2 className="a-title text-base">Profile</h2>

          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Mail size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Email</dt>
                <dd className="font-semibold">{employee.email}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <IdCard size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Employee code</dt>
                <dd className="font-mono font-semibold">{employee.employeeCode}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Briefcase size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Position</dt>
                <dd className="font-semibold">{employee.position}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Briefcase size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Department</dt>
                <dd className="font-semibold">{employee.department}</dd>
              </div>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
}
