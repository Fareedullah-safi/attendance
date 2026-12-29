import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";
import { createSessionToken, setSessionCookie, toPublicEmployee } from "@/Models/Admin/session";

// POST: employee logs in with email and password
export async function POST(request) {
  try {
    // 1. Connect to the database
    await dbConnect();

    // 2. Read the email and password from the form
    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");

    if (!email) {
      return NextResponse.json(
        { success: false, message: "Please enter your email." },
        { status: 400 }
      );
    }

    // 3. Find the employee. select("+passwordHash") asks for the hidden password field.
    const employee = await Employee.findOne({ email: email }).select("+passwordHash");

    // 4. Email not in the system
    if (!employee) {
      return NextResponse.json(
        {
          success: false,
          message: "Email not found. Please contact your admin to register you.",
        },
        { status: 404 }
      );
    }

    // 5. Account turned off by the admin
    if (employee.status !== "active") {
      return NextResponse.json(
        { success: false, message: "Your account is inactive. Please contact your admin." },
        { status: 403 }
      );
    }

    // 6. The admin created the account, but no password is set yet.
    //    The page will show the "create password" fields.
    if (!employee.passwordHash) {
      return NextResponse.json({
        success: true,
        needsPassword: true,
        message: "Welcome! Create a password to finish setting up your account.",
      });
    }

    // 7. Password is required when the account already has one
    if (!password) {
      return NextResponse.json(
        { success: false, message: "Please enter your password." },
        { status: 400 }
      );
    }

    // 8. Compare the typed password with the saved hash
    const isCorrect = await bcrypt.compare(password, employee.passwordHash);

    if (!isCorrect) {
      return NextResponse.json({ success: false, message: "Wrong password." }, { status: 401 });
    }

    // 9. Save the login time
    await Employee.updateOne({ _id: employee._id }, { lastLoginAt: new Date() });

    // 10. Create the token and put it in the cookie
    const token = await createSessionToken(employee._id.toString());
    const response = NextResponse.json({
      success: true,
      employee: toPublicEmployee(employee),
    });
    setSessionCookie(response, token);

    return response;
  } catch (error) {
    console.error("POST /api/employee/login failed:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
