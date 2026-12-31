import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/Lib/mongoDB";
import LeaveRequest from "@/Models/LeaveRequest";
import Attendance from "@/Models/Attendance";
import { requireSuperAdmin } from "@/Lib/AdminPermission/requireSuperAdmin";

export async function PATCH(request, { params }) {
  // 1. Only the super admin can approve or reject
  const check = await requireSuperAdmin();
  if (!check.ok) {
    return check.response;
  }

  try {
    await dbConnect();

    // 2. Read the leave id from the URL (Next 16 needs await)
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: "Invalid leave id." }, { status: 400 });
    }

    // 3. Read the body sent by the admin page
    const body = await request.json();
    const decision = body.decision;
    const adminNote = String(body.adminNote || "")
      .trim()
      .slice(0, 300);

    if (decision !== "approved" && decision !== "rejected") {
      return NextResponse.json(
        { success: false, message: "Choose approve or reject." },
        { status: 400 }
      );
    }

    // 4. Find the leave request
    const leave = await LeaveRequest.findById(id);

    if (!leave) {
      return NextResponse.json(
        { success: false, message: "Leave request not found." },
        { status: 404 }
      );
    }

    // 5. Only pending requests can be decided
    if (leave.status !== "pending") {
      return NextResponse.json(
        { success: false, message: "This request is already " + leave.status + "." },
        { status: 409 }
      );
    }

    // 6. If approving, the employee must not have checked in that day
    if (decision === "approved") {
      const existing = await Attendance.findOne({
        employee: leave.employee,
        date: leave.date,
      });

      if (existing && existing.checkIn) {
        return NextResponse.json(
          {
            success: false,
            message: "This employee already checked in on this day, so leave cannot be approved.",
          },
          { status: 409 }
        );
      }

      // 7. Create or update the "leave" attendance record for that day
      await Attendance.findOneAndUpdate(
        { employee: leave.employee, date: leave.date },
        {
          $set: {
            status: "leave",
            leaveNote: leave.reason,
            workedMinutes: 0,
          },
        },
        { upsert: true }
      );
    }

    // 8. Save the decision on the leave request
    leave.status = decision;
    leave.adminNote = adminNote;
    leave.decidedBy = check.admin?.email || "";
    leave.decidedAt = new Date();
    await leave.save();

    return NextResponse.json({ success: true, leave });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Could not save the decision." },
      { status: 500 }
    );
  }
}
