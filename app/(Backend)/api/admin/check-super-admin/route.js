import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/Lib/AdminPermission/adminPermissions";

// GET: tells the page whether the logged-in user is a super admin.
export async function GET() {
  // This checks the login and the super-admin role.
  const check = await requireSuperAdmin();

  // If the check failed, send back its message and status code.
  if (!check.ok) {
    return check.response;
  }

  // The user is a super admin.
  return NextResponse.json({ success: true, isSuperAdmin: true });
}
