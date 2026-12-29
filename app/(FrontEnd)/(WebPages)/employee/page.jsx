"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Clock, IdCard, Loader2, LogOut, Mail } from "lucide-react";
import ThemeToggle from "@/Lib/theme/ThemeToggle";

// "Ahmad Karimi" -> "AK"
function getInitials(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

// Turns "2026-12-29T06:00:00.000Z" into "Dec 29, 2026"
function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function EmployeeDashboardPage() {
  const router = useRouter();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  // 1. When the page opens, load the logged-in employee.
  //    If there is no valid login, go to the login page.
  useEffect(() => {
    async function loadMe() {
      try {
        const res = await fetch("/api/admin/employees/me");

        if (!res.ok) {
          router.replace("/login");
          return;
        }

        const data = await res.json();
        setEmployee(data.employee);
      } catch (error) {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadMe();
  }, [router]);

  // 2. Logout: delete the cookie on the server, then go to the login page
  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/employee/logout", { method: "POST" });
    } finally {
      router.replace("/login");
    }
  }

  // Waiting for the login check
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

  const isActive = employee.status === "active";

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
            disabled={loggingOut}
            className="a-btn inline-flex items-center gap-1.5 px-3 py-2 text-sm disabled:opacity-60"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">{loggingOut ? "Logging out..." : "Log out"}</span>
          </button>
        </div>
      </header>

      {/* Page content */}
      <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:p-6">
        <div>
          <p className="a-muted text-sm">Welcome back,</p>
          <h1 className="a-title text-2xl">{employee.name}</h1>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Attendance (placeholder for the next step) */}
          <section className="a-card p-5">
            <div className="flex items-center gap-2 text-[var(--muted)]">
              <Clock size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider">Today</span>
            </div>
            <p className="mt-3 text-xl font-semibold">Not checked in</p>
            <p className="a-muted mt-1 text-sm">Check-in will be available in the next update.</p>
            <button
              type="button"
              disabled
              className="a-btn mt-4 w-full py-2 text-sm disabled:opacity-50"
            >
              Check in
            </button>
          </section>

          {/* Shift */}
          <section className="a-card p-5">
            <div className="flex items-center gap-2 text-[var(--muted)]">
              <Clock size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider">Your shift</span>
            </div>
            <p className="mt-3 text-xl font-semibold">
              {employee.shiftStart} – {employee.shiftEnd}
            </p>
            <p className="a-muted mt-1 text-sm">
              Grace period: {employee.graceMinutes} minutes after shift start.
            </p>
          </section>

          {/* Account status */}
          <section className="a-card p-5">
            <div className="flex items-center gap-2 text-[var(--muted)]">
              <IdCard size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider">Account</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isActive ? "bg-emerald-500" : "bg-[var(--muted)]"
                }`}
              />
              <p className="text-xl font-semibold capitalize">{employee.status}</p>
            </div>
            <p className="a-muted mt-1 text-sm">Last login: {formatDate(employee.lastLoginAt)}</p>
          </section>
        </div>

        {/* Profile details */}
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
                <dd className="font-semibold">
                  {employee.department}{" "}
                  <span className="ml-1 text-xs font-normal capitalize text-[var(--muted)]">
                    · {employee.role}
                  </span>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Phone</dt>
                <dd className="font-semibold">{employee.phone || "-"}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock size={16} className="mt-0.5 text-[var(--muted)]" />
              <div>
                <dt className="a-muted">Joined</dt>
                <dd className="font-semibold">{formatDate(employee.createdAt)}</dd>
              </div>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
}
