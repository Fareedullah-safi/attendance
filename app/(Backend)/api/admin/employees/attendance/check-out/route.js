import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import { getCurrentEmployee } from "@/Models/Admin/session";
import Attendance from "@/Models/Attendance";
import { getTodayString, minutesBetween } from "@/Lib/attendance/rules";

export async function POST() {
  try {
    // 1. Must be logged in
    const employee = await getCurrentEmployee();
    if (!employee) {
      return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
    }

    await dbConnect();

    // 2. Find today's record
    const attendance = await Attendance.findOne({
      employee: employee._id,
      date: getTodayString(),
    });

    if (!attendance) {
      return NextResponse.json(
        { success: false, message: "You have not checked in today." },
        { status: 400 }
      );
    }

    // 3. Stop if already checked out
    if (attendance.checkOut) {
      return NextResponse.json(
        { success: false, message: "You already checked out today." },
        { status: 409 }
      );
    }

    // 4. Save the check-out and the worked minutes
    const now = new Date();
    attendance.checkOut = now;
    attendance.workedMinutes = minutesBetween(attendance.checkIn, now);
    await attendance.save();

    return NextResponse.json({ success: true, attendance: attendance });
  } catch (error) {
    console.error("POST /api/employee/attendance/check-out failed:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
