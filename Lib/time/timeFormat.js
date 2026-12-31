// Turns "17:30" into "5:30 PM" (for display)
export function formatTime12(value) {
  if (!value) return "-";

  const parts = value.split(":");
  const hour = Number(parts[0]);
  const minute = parts[1];

  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;

  return hour12 + ":" + minute + " " + period;
}

// Turns "17:30" into { hour: "5", minute: "30", period: "PM" }
export function splitTime(value) {
  const time = value || "09:00";
  const parts = time.split(":");
  const hour = Number(parts[0]);

  return {
    hour: String(hour % 12 === 0 ? 12 : hour % 12),
    minute: parts[1],
    period: hour >= 12 ? "PM" : "AM",
  };
}

// Turns { hour: "5", minute: "30", period: "PM" } into "17:30"
export function joinTime(parts) {
  let hour = Number(parts.hour) % 12;
  if (parts.period === "PM") {
    hour = hour + 12;
  }

  const hourText = String(hour).padStart(2, "0");
  return hourText + ":" + parts.minute;
}
