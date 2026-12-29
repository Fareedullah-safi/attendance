import { NextResponse } from "next/server";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";
import { requireSuperAdmin } from "@/Lib/AdminPermission/adminPermissions";

// The only fields an admin can change.
// employeeCode is not in this list, so it can never be changed.
const EDITABLE_FIELDS = [
  "name",
  "email",
  "phone",
  "department",
  "position",
  "role",
  "status",
  "shiftStart",
  "shiftEnd",
  "graceMinutes",
];

// PATCH: update one employee
export async function PATCH(request, { params }) {
  try {
    // 1. Only super admins can update
    const check = await requireSuperAdmin();
    if (!check.ok) {
      return check.response;
    }

    // 2. Connect to the database
    await dbConnect();

    // 3. In Next.js 16, params must be awaited
    const { id } = await params;

    // 4. Read the data sent from the form
    const body = await request.json();

    // 5. Copy only the fields that were sent
    const changes = {};
    for (const field of EDITABLE_FIELDS) {
      if (body[field] !== undefined) {
        changes[field] = body[field];
      }
    }

    // 6. Email is always saved in lowercase
    if (changes.email) {
      changes.email = String(changes.email).trim().toLowerCase();
    }

    // 7. Update and return the new employee
    const employee = await Employee.findByIdAndUpdate(id, changes, {
      new: true, // return the updated version
      runValidators: true, // check the rules in the model
    });

    if (!employee) {
      return NextResponse.json({ success: false, message: "Employee not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, employee: employee });
  } catch (error) {
    console.error("PATCH /api/admin/employees/[id] failed:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, message: "This email already exists." },
        { status: 409 }
      );
    }

    if (error.name === "ValidationError") {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    // CastError means the id in the URL is not a valid MongoDB id
    if (error.name === "CastError") {
      return NextResponse.json(
        { success: false, message: "Invalid employee id." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}

// DELETE: remove one employee
export async function DELETE(request, { params }) {
  try {
    // 1. Only super admins can delete
    const check = await requireSuperAdmin();
    if (!check.ok) {
      return check.response;
    }

    // 2. Connect and read the id from the URL
    await dbConnect();
    const { id } = await params;

    // 3. Delete the employee
    const employee = await Employee.findByIdAndDelete(id);

    if (!employee) {
      return NextResponse.json({ success: false, message: "Employee not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Employee deleted." });
  } catch (error) {
    console.error("DELETE /api/admin/employees/[id] failed:", error);

    if (error.name === "CastError") {
      return NextResponse.json(
        { success: false, message: "Invalid employee id." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
