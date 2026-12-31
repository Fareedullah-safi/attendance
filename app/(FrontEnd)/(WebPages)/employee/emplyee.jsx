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
  const res = await fetch("/api/admin/employees/attendance/today", { cache: "no-store" });
  const data = await res.json();
  return res.ok && data.success ? data.attendance : null;
}

// ============================================================
// 2. PAGE
// ============================================================

export default function EmployeeDashboardPage() {
  const router = useRouter();

  const [employee, setEmployee] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // 1. When the page opens, load the employee and today's attendance
  useEffect(() => {
    async function loadAll() {
      try {
        const me = await fetchMe();

        if (!me) {
          router.replace("/login");
          return;
        }

        setEmployee(me);
        setAttendance(await fetchToday());
      } catch (error) {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadAll();
  }, [router]);

  // 2. Check in or check out. kind is "check-in" or "check-out".
  async function handleAttendance(kind) {
    setBusy(true);
    setMessage("");

    try {
      const res = await fetch(
        "/api/admin/employees/attendance/" + kind,
        { method: "POST" },
        { cache: "no-store" }
      );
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

  // 3. Logout: delete the cookie, then go to the login page
  async function handleLogout() {
    await fetch("/api/admin/employees/logout", { method: "POST" });
    router.replace("/login");
  }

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

  // Simple values for the Today card
  const checkedIn = Boolean(attendance);
  const checkedOut = Boolean(attendance && attendance.checkOut);
  const onLeave = Boolean(attendance) && attendance.status === "leave";
  const isLateToday = Boolean(attendance) && attendance.status === "late";

  let headline = "Not checked in";
  let detail = "Press the button when you arrive.";

  if (onLeave) {
    headline = "On leave";
    detail = "Your leave for today is approved.";
  } else if (checkedIn && !checkedOut) {
    headline = "Working";
    detail = "Checked in at " + formatClock(attendance.checkIn);
  } else if (checkedOut) {
    headline = "Done for today";
    detail = "In " + formatClock(attendance.checkIn) + " · Out " + formatClock(attendance.checkOut);
  }

  // Which button to show (only one at a time)
  const showCheckIn = !checkedIn;
  const showCheckOut = checkedIn && !checkedOut && !onLeave;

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

            {checkedOut ? (
              <p className="mt-2 text-sm">
                Worked:{" "}
                <span className="font-semibold">{formatWorked(attendance.workedMinutes)}</span>
              </p>
            ) : null}

            {/* One button at a time */}
            {showCheckIn ? (
              <button
                type="button"
                onClick={() => handleAttendance("check-in")}
                disabled={busy}
                className="a-btn mt-4 inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-60"
              >
                <LogIn size={16} />
                {busy ? "Please wait..." : "Check in"}
              </button>
            ) : null}

            {showCheckOut ? (
              <button
                type="button"
                onClick={() => handleAttendance("check-out")}
                disabled={busy}
                className="a-btn mt-4 inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-60"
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
        <LeaveCard checkedIn={checkedIn && !onLeave} />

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
