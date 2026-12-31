import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import { checkEmployeeSession } from "@/Models/Admin/session";
import Employee from "@/Models/Admin/Employee";
import Attendance from "@/Models/Attendance";
import LeaveRequest from "@/Models/LeaveRequest";
import { getTodayString } from "@/Lib/attendance/rules";

// GET: returns today's leave request for the logged-in employee
export async function GET() {
  try {
    // 1. Check that an employee is logged in
    const { employee } = await checkEmployeeSession();

    if (!employee) {
      return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
    }

    await dbConnect();

    // 2. Find only this employee's request for today
    const today = getTodayString(new Date());
    const leave = await LeaveRequest.findOne({
      employee: employee._id,
      date: today,
    });

    return NextResponse.json({ success: true, leave: leave || null });
  } catch (error) {
    return NextResponse.json({ success: false, message: "Could not load leave." }, { status: 500 });
  }
}

// POST: sends a leave request for today with a reason
export async function POST(request) {
  try {
    // 1. Check that an employee is logged in
    const { employee: sessionEmployee } = await checkEmployeeSession();

    if (!sessionEmployee) {
      return NextResponse.json({ success: false, message: "Please log in." }, { status: 401 });
    }

    await dbConnect();

    // 2. Read and check the reason
    const body = await request.json();
    const reason = String(body.reason || "").trim();

    if (reason.length < 5) {
      return NextResponse.json(
        { success: false, message: "Reason must be at least 5 characters." },
        { status: 400 }
      );
    }

    if (reason.length > 300) {
      return NextResponse.json(
        { success: false, message: "Reason must be 300 characters or less." },
        { status: 400 }
      );
    }

    // 3. Load the full employee from the database
    const employee = await Employee.findById(sessionEmployee._id);

    if (!employee) {
      return NextResponse.json({ success: false, message: "Employee not found." }, { status: 404 });
    }

    const today = getTodayString(new Date());

    // 4. Block the request if the employee already checked in today
    const attendance = await Attendance.findOne({
      employee: employee._id,
      date: today,
    });

    if (attendance && attendance.checkIn) {
      return NextResponse.json(
        { success: false, message: "You already checked in today." },
        { status: 409 }
      );
    }

    // 5. Remove an old cancelled request for today, so a new one can be sent
    await LeaveRequest.deleteOne({
      employee: employee._id,
      date: today,
      status: "cancelled",
    });

    // 6. Only one request per employee per day
    const existing = await LeaveRequest.findOne({
      employee: employee._id,
      date: today,
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: "You already sent a leave request for today." },
        { status: 409 }
      );
    }

    // 7. Copy the employee details into the request
    const info = {
      name: employee.name,
      email: employee.email,
      phone: employee.phone || "",
      employeeCode: employee.employeeCode,
      department: employee.department,
      position: employee.position,
      role: employee.role,
      status: employee.status,
      shiftStart: employee.shiftStart,
      shiftEnd: employee.shiftEnd,
      graceMinutes: employee.graceMinutes,
    };

    // 8. Save the request
    const leave = await LeaveRequest.create({
      employee: employee._id,
      employeeInfo: info,
      date: today,
      reason: reason,
    });

    return NextResponse.json({ success: true, leave: leave }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Could not send leave request." },
      { status: 500 }
    );
  }
}
