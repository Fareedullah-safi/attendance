// app/(Backend)/api/admin/employees/attendance/check-in/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Attendance from "@/Models/Attendance";
import LeaveRequest from "@/Models/LeaveRequest";
import { checkEmployeeSession } from "@/Models/Admin/session";
import { getTodayString, getNowTimeString, isLate } from "@/Lib/attendance/rules";

export async function POST() {
  // 1. Check that the employee is logged in
  const session = await checkEmployeeSession();
  if (!session.employee) {
    return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
  }

  const employee = session.employee;

  try {
    await dbConnect();

    const now = new Date();
    const today = getTodayString(now);

    // 2. Stop if there is already an attendance record today
    const existing = await Attendance.findOne({
      employee: employee._id,
      date: today,
    });

    if (existing) {
      if (existing.status === "leave") {
        return NextResponse.json(
          {
            success: false,
            message: "Your leave is approved for today. You cannot check in.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { success: false, message: "You already checked in today." },
        { status: 409 }
      );
    }

    // 3. Check the leave request for today (this is the second safety check)
    const leave = await LeaveRequest.findOne({
      employee: employee._id,
      date: today,
    });

    if (leave && leave.status === "approved") {
      return NextResponse.json(
        {
          success: false,
          message: "Your leave is approved for today. You cannot check in.",
        },
        { status: 409 }
      );
    }

    if (leave && leave.status === "pending") {
      return NextResponse.json(
        {
          success: false,
          message: "Your leave request is waiting for admin answer.",
        },
        { status: 409 }
      );
    }

    // 4. Everything is clear, so save the check-in
    // isLate needs the time as text like "09:20"
    const checkInTime = getNowTimeString(now);
    const late = isLate(checkInTime, employee.shiftStart, employee.graceMinutes);

    const record = await Attendance.create({
      employee: employee._id,
      date: today,
      checkIn: now,
      status: late ? "late" : "present",
    });

    return NextResponse.json({ success: true, attendance: record }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "You already checked in today." },
        { status: 409 }
      );
    }
    console.error("Check-in error:", error);
    return NextResponse.json({ success: false, message: "Could not check in." }, { status: 500 });
  }
}
