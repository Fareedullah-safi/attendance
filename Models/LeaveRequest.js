// Models/LeaveRequest.js
import mongoose from "mongoose";

// Employee details saved with each leave request
const employeeInfoSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    employeeCode: { type: String, default: "" },
    department: { type: String, default: "" },
    position: { type: String, default: "" },
    role: { type: String, default: "" },
    status: { type: String, default: "" },
    shiftStart: { type: String, default: "" },
    shiftEnd: { type: String, default: "" },
    graceMinutes: { type: Number, default: 0 },
  },
  { _id: false }
);

const leaveRequestSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    employeeInfo: {
      type: employeeInfoSchema,
      default: () => ({}),
    },
    date: { type: String, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
    },
    adminNote: { type: String, default: "", trim: true, maxlength: 300 },
    decidedBy: { type: String, default: "" },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// One request per employee per day
leaveRequestSchema.index({ employee: 1, date: 1 }, { unique: true });

// Remove the old cached model so the new schema is used
if (mongoose.models.LeaveRequest) {
  mongoose.deleteModel("LeaveRequest");
}

const LeaveRequest = mongoose.model("LeaveRequest", leaveRequestSchema);

export default LeaveRequest;
