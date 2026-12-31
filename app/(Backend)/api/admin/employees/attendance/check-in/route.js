// app/(Backend)/api/admin/employees/attendance/check-in/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Attendance from "@/Models/Attendance";
import LeaveRequest from "@/Models/LeaveRequest";
import { checkEmployeeSession } from "@/Models/Admin/session";
import { getTodayString, getNowTimeString, isLate } from "@/Lib/attendance/rules";

export async function POST() {
  const session = await checkEmployeeSession();
  if (!session.employee) {
    return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
  }

  const employee = session.employee;

  try {
    await dbConnect();

    const now = new Date();
    const today = getTodayString(now);

    // Only one attendance record per day
    const existing = await Attendance.findOne({
      employee: employee._id,
      date: today,
    });

    if (existing) {
      // An approved leave day is also a record, so check-in is blocked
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

    // isLate needs the time as text like "09:20", not a Date
    const checkInTime = getNowTimeString(now);
    const late = isLate(checkInTime, employee.shiftStart, employee.graceMinutes);

    const record = await Attendance.create({
      employee: employee._id,
      date: today,
      checkIn: now,
      status: late ? "late" : "present",
    });

    // The employee came to the office, so any pending leave request is cancelled
    await LeaveRequest.updateOne(
      { employee: employee._id, date: today, status: "pending" },
      {
        $set: {
          status: "cancelled",
          adminNote: "Employee checked in at the office.",
        },
      }
    );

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
