import { NextResponse } from "next/server";
import { getAdminSession } from "@/Lib/getAllCookies/getAdminSession";

// Returns { ok: true, admin } when the logged-in user is a super admin.
// Otherwise it returns { ok: false, response }, and the route sends that response back.
export async function requireSuperAdmin() {
  let admin = null;

  try {
    admin = await getAdminSession();
  } catch (error) {
    console.error("Session check failed:", error);
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Could not check your login." },
        { status: 500 }
      ),
    };
  }

  // Nobody is logged in
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Please log in first." },
        { status: 401 }
      ),
    };
  }

  // Logged in, but not a super admin
  if (admin.role !== "super-admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Only super admins can manage employees." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, admin: admin };
}
