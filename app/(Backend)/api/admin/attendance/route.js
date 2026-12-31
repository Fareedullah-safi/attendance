// app/api/admin/attendance/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";
import Attendance from "@/Models/Attendance";
import { requireSuperAdmin } from "@/Lib/AdminPermission/requireSuperAdmin";
import { getTodayString } from "@/Lib/attendance/rules";

// GET /api/admin/attendance?month=2026-12
// Returns every employee, every attendance record for that month,
// and today's date (Afghanistan time) from the server.
export async function GET(request) {
  // 1. Only the super admin can see attendance
  const check = await requireSuperAdmin();
  if (!check.ok) {
    return check.response;
  }

  try {
    await dbConnect();

    // 2. Read and check the month ("YYYY-MM")
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") || "";

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json(
        { success: false, message: "Month must look like 2026-12." },
        { status: 400 }
      );
    }

    // 3. Load all employees (sorted by code)
    const employees = await Employee.find({}).sort({ employeeCode: 1 }).lean();

    // 4. Load the records for this month. Dates are "YYYY-MM-DD" text,
    //    so a "starts with 2026-12" search finds the whole month.
    const records = await Attendance.find({
      date: { $regex: "^" + month },
    }).lean();

    return NextResponse.json({
      success: true,
      today: getTodayString(new Date()),
      employees: employees,
      records: records,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Could not load attendance." },
      { status: 500 }
    );
  }
}
