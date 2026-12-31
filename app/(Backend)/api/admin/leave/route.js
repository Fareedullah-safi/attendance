import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import LeaveRequest from "@/Models/LeaveRequest";
import { requireSuperAdmin } from "@/Lib/AdminPermission/requireSuperAdmin";

export async function GET() {
  try {
    const check = await requireSuperAdmin();
    if (!check.ok) {
      return check.response;
    }

    await dbConnect();

    // All leave requests, newest first
    const leaves = await LeaveRequest.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json({ success: true, leaves: leaves });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Could not load leave messages." },
      { status: 500 }
    );
  }
}
