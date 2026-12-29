import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";
import { createSessionToken, setSessionCookie, toPublicEmployee } from "@/Models/Admin/session";

const MIN_PASSWORD_LENGTH = 8;

// POST: employee creates their first password
export async function POST(request) {
  try {
    // 1. Connect to the database
    await dbConnect();

    // 2. Read the form data
    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    const confirmPassword = String(body.confirmPassword || "");

    // 3. Check the form
    if (!email) {
      return NextResponse.json(
        { success: false, message: "Please enter your email." },
        { status: 400 }
      );
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { success: false, message: "Passwords do not match." },
        { status: 400 }
      );
    }

    // 4. Find the employee
    const employee = await Employee.findOne({ email: email }).select("+passwordHash");

    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message: "Email not found. Please contact your admin to register you.",
        },
        { status: 404 }
      );
    }

    if (employee.status !== "active") {
      return NextResponse.json(
        { success: false, message: "Your account is inactive. Please contact your admin." },
        { status: 403 }
      );
    }

    // 5. Do not allow overwriting a password that already exists
    if (employee.passwordHash) {
      return NextResponse.json(
        { success: false, message: "A password is already set. Please log in." },
        { status: 409 }
      );
    }

    // 6. Hash the password and save it. The plain password is never stored.
    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date();

    await Employee.updateOne(
      { _id: employee._id },
      {
        passwordHash: passwordHash,
        passwordSetAt: now,
        lastLoginAt: now,
      }
    );

    // 7. Load the updated employee and log them in right away
    const updated = await Employee.findById(employee._id);
    const token = await createSessionToken(updated._id.toString());

    const response = NextResponse.json({
      success: true,
      employee: toPublicEmployee(updated),
    });
    setSessionCookie(response, token);

    return response;
  } catch (error) {
    console.error("POST /api/employee/set-password failed:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
