import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import { getCurrentEmployee } from "@/Models/Admin/session";
import Attendance from "@/Models/Attendance";
import { getTodayString } from "@/Lib/attendance/rules";

export async function GET() {
  try {
    // 1. Must be logged in
    const employee = await getCurrentEmployee();
    if (!employee) {
      return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
    }

    // 2. Find today's record for this employee
    await dbConnect();
    const attendance = await Attendance.findOne({
      employee: employee._id,
      date: getTodayString(),
    });

    // 3. Send it back (null means not checked in yet)
    return NextResponse.json({ success: true, attendance: attendance });
  } catch (error) {
    console.error("GET /api/employee/attendance/today failed:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
