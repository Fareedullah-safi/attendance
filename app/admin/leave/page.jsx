// app/admin/leave/page.jsx
"use client";

import { useState } from "react";
import useSWR from "swr";

const fetcher = (url) => fetch(url).then((res) => res.json());

// Gives a tab button the "active" look when it is the chosen tab
function tabStyle(name, currentTab) {
  if (name === currentTab) {
    return "rounded-xl bg-[var(--button)] px-3 py-1.5 text-sm font-semibold text-white";
  }
  return "rounded-xl border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--muted)]";
}

// Reads the employee details.
// New records keep them inside employeeInfo.
// Old records keep them at the top level.
function getInfo(leave) {
  if (leave.employeeInfo) {
    return {
      name: leave.employeeInfo.name,
      code: leave.employeeInfo.employeeCode,
      email: leave.employeeInfo.email,
      department: leave.employeeInfo.department,
      position: leave.employeeInfo.position,
    };
  }
  return {
    name: leave.employeeName,
    code: leave.employeeCode,
    email: leave.employeeEmail,
    department: leave.department,
    position: leave.position,
  };
}

// Colour for the status badge
function statusStyle(status) {
  if (status === "approved") {
    return "bg-emerald-500/15 text-emerald-500";
  }
  if (status === "rejected") {
    return "bg-rose-500/15 text-rose-500";
  }
  return "bg-amber-500/15 text-amber-500";
}

export default function AdminLeavePage() {
  const { data, error, isLoading, mutate } = useSWR("/api/admin/leave", fetcher);

  // Which tab is open: "pending", "approved", "rejected" or "all"
  const [tab, setTab] = useState("pending");

  // The _id of the row the admin clicked
  const [selectedId, setSelectedId] = useState(null);

  // The optional message the admin writes to the employee
  const [adminNote, setAdminNote] = useState("");

  // True while we are sending Approve or Reject
  const [saving, setSaving] = useState(false);

  // Text shown after Approve or Reject (success or error)
  const [resultText, setResultText] = useState("");

  // Use the list only if the server sent an array
  let leaves = [];
  if (data && Array.isArray(data.leaves)) {
    leaves = data.leaves;
  }

  // Keep only the rows that match the chosen tab
  let shown = leaves;
  if (tab !== "all") {
    shown = leaves.filter((leave) => leave.status === tab);
  }

  // The request that is open in the right panel (or null)
  const selected = leaves.find((leave) => leave._id === selectedId) || null;

  // Runs when a row is clicked
  function chooseRow(leave) {
    setSelectedId(leave._id);
    setAdminNote("");
    setResultText("");
  }

  // Sends "approved" or "rejected" to the server
  async function sendDecision(decision) {
    setSaving(true);
    setResultText("");

    try {
      const res = await fetch("/api/admin/leave/" + selected._id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: decision, adminNote: adminNote }),
      });
      const result = await res.json();

      if (!res.ok || !result.success) {
        setResultText(result.message || "Something went wrong.");
      } else {
        if (decision === "approved") {
          setResultText("Leave approved.");
        } else {
          setResultText("Leave rejected.");
        }
        setAdminNote("");
        // Reload the list so the status changes on screen
        mutate();
      }
    } catch (err) {
      setResultText("Could not reach the server.");
    }

    setSaving(false);
  }

  const info = selected ? getInfo(selected) : null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="a-title text-xl font-bold">Leave messages</h1>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("pending")}
          className={tabStyle("pending", tab)}
        >
          Pending
        </button>
        <button
          type="button"
          onClick={() => setTab("approved")}
          className={tabStyle("approved", tab)}
        >
          Approved
        </button>
        <button
          type="button"
          onClick={() => setTab("rejected")}
          className={tabStyle("rejected", tab)}
        >
          Rejected
        </button>
        <button type="button" onClick={() => setTab("all")} className={tabStyle("all", tab)}>
          All
        </button>
      </div>

      {isLoading && <p>Loading...</p>}
      {error && <p className="text-rose-500">Error: {error.message}</p>}
      {data && !Array.isArray(data.leaves) && (
        <p className="text-rose-500">The server did not send a list.</p>
      )}

      {/* Two columns on big screens: list on the left, details on the right */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        {/* LEFT: the list */}
        <div className="flex flex-col gap-2">
          {!isLoading && shown.length === 0 && (
            <p className="text-sm text-[var(--muted)]">No requests here.</p>
          )}

          {shown.map((leave) => {
            const rowInfo = getInfo(leave);

            // Highlight the row that is open in the right panel
            let rowStyle = "border-[var(--border)]";
            if (selected && selected._id === leave._id) {
              rowStyle = "border-[var(--accent)] bg-[var(--accent-soft)]";
            }

            return (
              <button
                key={leave._id}
                type="button"
                onClick={() => chooseRow(leave)}
                className={"flex flex-col gap-1 rounded-xl border p-3 text-left " + rowStyle}
              >
                <p className="font-semibold">{rowInfo.name}</p>
                <p className="text-sm text-[var(--muted)]">
                  Code: {rowInfo.code} · Date: {leave.date}
                </p>
                <p className="text-sm text-[var(--muted)]">Reason: {leave.reason}</p>
                <span
                  className={
                    "w-fit rounded-full px-2 py-0.5 text-xs font-semibold " +
                    statusStyle(leave.status)
                  }
                >
                  {leave.status}
                </span>
              </button>
            );
          })}
        </div>

        {/* RIGHT: the details panel */}
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-4">
          {!selected && (
            <p className="text-sm text-[var(--muted)]">Click a request to see its details.</p>
          )}

          {selected && (
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-lg font-bold">{info.name}</p>
                <p className="text-sm text-[var(--muted)]">
                  Code: {info.code} · {info.position} · {info.department}
                </p>
                <p className="text-sm text-[var(--muted)]">Email: {info.email}</p>
              </div>

              <p className="text-sm text-[var(--muted)]">Leave date: {selected.date}</p>
              <p className="text-sm text-[var(--muted)]">
                Sent: {new Date(selected.createdAt).toLocaleString()}
              </p>

              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-xs font-semibold text-[var(--muted)]">Reason from employee</p>
                <p className="text-sm">{selected.reason}</p>
              </div>

              <span
                className={
                  "w-fit rounded-full px-2 py-0.5 text-xs font-semibold " +
                  statusStyle(selected.status)
                }
              >
                {selected.status}
              </span>

              {/* Only pending requests can be decided */}
              {selected.status === "pending" && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold">Message to employee (optional)</label>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Example: Get well soon. / Please come to the office."
                      className="a-inp w-full rounded-lg p-2 text-sm"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => sendDecision("rejected")}
                      className="flex-1 rounded-lg border border-rose-500 px-4 py-2 text-sm font-semibold text-rose-500 disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => sendDecision("approved")}
                      className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              )}

              {selected.status !== "pending" && (
                <p className="text-sm text-[var(--muted)]">
                  This request is already {selected.status}.
                </p>
              )}

              {selected.adminNote && (
                <p className="text-sm text-[var(--muted)]">Admin message: {selected.adminNote}</p>
              )}

              {resultText && <p className="text-sm font-semibold">{resultText}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
