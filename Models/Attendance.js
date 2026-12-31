import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    // Which employee this record belongs to
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },

    // The day, for example "2026-12-29"
    date: {
      type: String,
      required: true,
    },

    // Check-in and check-out for this day (one each)
    checkIn: {
      type: Date,
      required: true,
    },
    checkOut: {
      type: Date,
      default: null,
    },

    // "late" if the check-in was after shift start + grace minutes
    status: {
      type: String,
      enum: ["present", "late"],
      default: "present",
    },

    // Minutes between check-in and check-out
    workedMinutes: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// One record per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);

export default Attendance;
