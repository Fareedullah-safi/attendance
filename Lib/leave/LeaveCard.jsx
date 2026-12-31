// Lib/leave/LeaveCard.jsx
"use client";

import { useEffect, useState } from "react";
import { CalendarDays, X } from "lucide-react";

// Returns the title, colours and default text for each status
function getStatusInfo(leave) {
  if (leave.status === "approved") {
    return {
      title: "Leave approved",
      box: "border-emerald-500 bg-emerald-500/15 text-emerald-500",
      defaultText: "Your leave for today is approved.",
    };
  }

  if (leave.status === "rejected") {
    return {
      title: "Leave rejected",
      box: "border-rose-500 bg-rose-500/15 text-rose-500",
      defaultText: "Your leave was not approved. Please come to the office.",
    };
  }

  // pending
  return {
    title: "Leave request sent",
    box: "border-amber-500 bg-amber-500/15 text-amber-500",
    defaultText: "Waiting for admin approval.",
  };
}

export default function LeaveCard({ checkedIn, onLeaveChange }) {
  // Today's leave request from the database (null = no request)
  const [leave, setLeave] = useState(null);

  // The logged-in employee's details (name, code, email...)
  const [me, setMe] = useState(null);

  // Which popup is open
  const [showReason, setShowReason] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // The text the employee types
  const [reason, setReason] = useState("");

  // Error message and "sending" state
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  // Saves the leave on this card and tells the dashboard its status
  // The dashboard gets "approved", "rejected", "pending" or null
  function saveLeave(newLeave) {
    setLeave(newLeave);

    if (onLeaveChange) {
      if (newLeave && newLeave.status !== "cancelled") {
        onLeaveChange(newLeave.status);
      } else {
        onLeaveChange(null);
      }
    }
  }

  // When the card opens, load the employee details and today's leave
  useEffect(() => {
    async function loadData() {
      try {
        const meResponse = await fetch("/api/admin/employees/me");
        const meData = await meResponse.json();
        if (meData.success) {
          setMe(meData.employee);
        }

        const leaveResponse = await fetch("/api/admin/employees/leave");
        const leaveData = await leaveResponse.json();
        if (leaveData.success) {
          saveLeave(leaveData.leave);
        }
      } catch (error) {
        setMessage("Could not load leave.");
      }
    }
    loadData();
  }, []);

  // A cancelled request does not count, so treat it as no request
  const activeLeave = leave && leave.status !== "cancelled" ? leave : null;

  // The colours and text for the status box (null if no request)
  const statusInfo = activeLeave ? getStatusInfo(activeLeave) : null;

  // Button "Next" on the reason popup
  function goNext() {
    if (reason.trim() === "") {
      setMessage("Please write a reason. Leave is not sent without a reason.");
      return;
    }
    setMessage("");
    setShowReason(false);
    setShowConfirm(true);
  }

  // Button "No, go back" on the confirm popup
  function goBack() {
    setMessage("");
    setShowConfirm(false);
    setShowReason(true);
  }

  // Close any popup
  function closePopups() {
    setShowReason(false);
    setShowConfirm(false);
    setMessage("");
  }

  // Button "Yes, send request"
  async function sendLeave() {
    // Show "Sending..." on the button
    setSending(true);
    setMessage("");

    try {
      // Send only the reason. The server reads the employee from the login
      // and saves the employee details with the request.
      const response = await fetch("/api/admin/employees/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });

      // Read the answer from the server
      const result = await response.json();

      if (result.success) {
        // Save the new request, clear the text, close the popup
        saveLeave(result.leave);
        setReason("");
        setShowConfirm(false);
      } else {
        // Show the error from the server
        setMessage(result.message);
      }
    } catch (error) {
      setMessage("Cannot reach the server. Please try again.");
    }

    // Turn off "Sending..."
    setSending(false);
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      {/* If there is no leave request, show the button */}
      {!activeLeave && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">Need leave today?</p>
            <p className="text-sm text-[var(--muted)]">
              Send a request with a reason before you check in.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReason(true)}
            className="a-btn inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
          >
            <CalendarDays size={16} />
            Request leave
          </button>
        </div>
      )}

      {/* If there is a leave request, show its status in a coloured box */}
      {activeLeave && statusInfo && (
        <div className={"rounded-lg border p-3 " + statusInfo.box}>
          <p className="text-sm font-semibold">{statusInfo.title}</p>

          {/* Admin's message if there is one, otherwise the default text */}
          <p className="mt-2 text-sm">
            {activeLeave.adminNote
              ? "Admin response: " + activeLeave.adminNote
              : statusInfo.defaultText}
          </p>

          <p className="mt-2 text-xs text-[var(--muted)]">Your reason: {activeLeave.reason}</p>
        </div>
      )}

      {/* POPUP 1: write the reason */}
      {showReason && (
        <div className="fixed inset-0 z-[650] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex items-start justify-between">
              <p className="text-base font-semibold text-[var(--foreground)]">
                Request leave for today
              </p>
              <button type="button" onClick={closePopups} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <label className="mb-1 block text-sm font-medium text-[var(--foreground)]">
              Reason
            </label>
            <textarea
              rows={4}
              maxLength={300}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Example: Doctor appointment"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--foreground)] outline-none"
            />

            {message && <p className="mt-2 text-sm text-red-500">{message}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closePopups}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={goNext}
                className="a-btn rounded-lg px-4 py-2 text-sm font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 2: "Are you sure?" */}
      {showConfirm && (
        <div className="fixed inset-0 z-[650] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-base font-semibold text-[var(--foreground)]">Are you sure?</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Send a leave request for today with this reason?
            </p>

            {/* Who is sending the request */}
            {me && (
              <div className="mt-3 text-sm text-[var(--foreground)]">
                <p className="font-semibold">{me.name}</p>
                <p className="text-[var(--muted)]">
                  Code: {me.employeeCode} · {me.email}
                </p>
              </div>
            )}

            <div className="mt-3 rounded-lg bg-[var(--surface-soft)] p-3 text-sm text-[var(--foreground)]">
              {reason}
            </div>

            {message && <p className="mt-2 text-sm text-red-500">{message}</p>}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={goBack}
                disabled={sending}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)]"
              >
                No, go back
              </button>
              <button
                type="button"
                onClick={sendLeave}
                disabled={sending}
                className="a-btn rounded-lg px-4 py-2 text-sm font-medium"
              >
                {sending ? "Sending..." : "Yes, send request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
