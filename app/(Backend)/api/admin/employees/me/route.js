import { NextResponse } from "next/server";
import { checkEmployeeSession, toPublicEmployee } from "@/Models/Admin/session";

// GET: returns the logged-in employee, or 401 with the reason
export async function GET() {
  const { employee, reason } = await checkEmployeeSession();

  if (!employee) {
    return NextResponse.json(
      { success: false, message: reason || "Please log in.", reason: reason },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    employee: toPublicEmployee(employee),
  });
}
