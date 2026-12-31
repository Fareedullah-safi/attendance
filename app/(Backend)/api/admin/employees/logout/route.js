import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/Models/Admin/session";

// POST: remove the login cookie
export async function POST() {
  const response = NextResponse.json({ success: true, message: "Logged out." });
  clearSessionCookie(response);
  return response;
}
