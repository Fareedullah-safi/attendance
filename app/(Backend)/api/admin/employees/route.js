import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";
import { requireSuperAdmin } from "@/Lib/AdminPermission/adminPermissions";

// Makes the next employee code.
// If the last employee is EMP-0007, this returns EMP-0008.
async function makeNextEmployeeCode() {
  // Find the employee with the biggest code (the last one added)
  const lastEmployee = await Employee.findOne().sort({ employeeCode: -1 });

  let nextNumber = 1;

  if (lastEmployee) {
    // "EMP-0007".split("-") gives ["EMP", "0007"]
    const lastNumber = Number(lastEmployee.employeeCode.split("-")[1]);
    nextNumber = lastNumber + 1;
  }

  // padStart(4, "0") turns 8 into "0008"
  return "EMP-" + String(nextNumber).padStart(4, "0");
}

// GET: send back the list of all employees
export async function GET() {
  try {
    // 1. Only super admins can see the list
    const check = await requireSuperAdmin();
    if (!check.ok) {
      return check.response;
    }

    // 2. Connect to the database
    await dbConnect();

    // 3. Read all employees, newest first
    const employees = await Employee.find().sort({ createdAt: -1 });

    // 4. Send them back
    return NextResponse.json({ success: true, employees: employees });
  } catch (error) {
    console.error("GET /api/admin/employees failed:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

// POST: create a new employee
export async function POST(request) {
  try {
    // 1. Only super admins can create employees
    const check = await requireSuperAdmin();
    if (!check.ok) {
      return check.response;
    }

    // 2. Connect to the database
    await dbConnect();

    // 3. Read the data sent from the form
    const body = await request.json();

    // 4. Take only the fields we allow.
    //    employeeCode is NOT taken from the client. The server makes it.
    const name = String(body.name || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const department = String(body.department || "").trim();
    const position = String(body.position || "").trim();

    // 5. Check the required fields
    if (!name || !email || !department || !position) {
      return NextResponse.json(
        { success: false, message: "Name, email, department and position are required." },
        { status: 400 }
      );
    }

    // 6. Check that the email is not already used
    const existing = await Employee.findOne({ email: email });
    if (existing) {
      return NextResponse.json(
        { success: false, message: "This email is already used." },
        { status: 409 }
      );
    }

    // 7. Make the employee code
    const employeeCode = await makeNextEmployeeCode();

    // 8. Save the employee to MongoDB
    const employee = await Employee.create({
      employeeCode: employeeCode,
      name: name,
      email: email,
      phone: body.phone || "",
      department: department,
      position: position,
      role: body.role || "employee",
      status: body.status || "active",
      shiftStart: body.shiftStart || "09:00",
      shiftEnd: body.shiftEnd || "17:00",
      graceMinutes: body.graceMinutes ?? 15,
    });

    // 9. Send back the new employee with status 201 (created)
    return NextResponse.json({ success: true, employee: employee }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/employees failed:", error);

    // 11000 means a duplicate value (email or employee code)
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "This email or employee code already exists." },
        { status: 409 }
      );
    }

    // ValidationError means a value is wrong (for example, an unknown department)
    if (error.name === "ValidationError") {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
