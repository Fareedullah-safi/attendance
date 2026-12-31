// app/(Backend)/api/admin/employees/attendance/check-out/route.js
import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Attendance from "@/Models/Attendance";
import { checkEmployeeSession } from "@/Models/Admin/session";
import { getTodayString } from "@/Lib/attendance/rules";

export async function POST() {
  // 1. Check that the employee is logged in
  const session = await checkEmployeeSession();
  if (!session.employee) {
    return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
  }

  const employee = session.employee;

  try {
    await dbConnect();

    // 2. Find today's attendance record
    const now = new Date();
    const today = getTodayString(now);

    const attendance = await Attendance.findOne({
      employee: employee._id,
      date: today,
    });

    if (!attendance) {
      return NextResponse.json(
        { success: false, message: "You have not checked in today." },
        { status: 400 }
      );
    }

    // 3. Stop if the employee already checked out
    if (attendance.checkOut) {
      return NextResponse.json(
        { success: false, message: "You already checked out today." },
        { status: 409 }
      );
    }

    // 4. Work out the worked minutes: (now - check-in) in minutes
    const workedMs = now.getTime() - new Date(attendance.checkIn).getTime();
    const workedMinutes = Math.max(0, Math.round(workedMs / 60000));

    // 5. Save the check-out time and the worked minutes
    attendance.checkOut = now;
    attendance.workedMinutes = workedMinutes;
    await attendance.save();

    return NextResponse.json({ success: true, attendance });
  } catch (error) {
    console.error("Check-out error:", error);
    return NextResponse.json({ success: false, message: "Could not check out." }, { status: 500 });
  }
}
