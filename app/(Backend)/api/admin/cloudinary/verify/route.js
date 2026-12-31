import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/Lib/AdminPermission/adminPermissions";

export async function GET() {
  try {
    // Checks that the user is logged in and is a super admin.
    const check = await requireSuperAdmin();

    // If the check failed, send back its message and status code (401 or 403).
    if (!check.ok) {
      return check.response;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
