import mongoose from "mongoose";

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: "" },
    department: {
      type: String,
      required: true,
      enum: ["Engineering", "Design", "Sales", "Marketing", "Finance", "HR"],
    },
    position: { type: String, required: true, trim: true },
    role: { type: String, enum: ["employee", "manager"], default: "employee" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    shiftStart: { type: String, default: "09:00" },
    shiftEnd: { type: String, default: "17:00" },
    graceMinutes: { type: Number, default: 15, min: 0 },

    // Login fields
    passwordHash: { type: String, default: null, select: false },
    passwordSetAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Remove the old model if Next.js kept one during hot reload.
// This makes sure the latest schema (with passwordHash) is always used.
if (mongoose.models.Employee) {
  mongoose.deleteModel("Employee");
}

const Employee = mongoose.model("Employee", employeeSchema);

export default Employee;
