import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import dbConnect from "@/Lib/mongoDB";
import Employee from "@/Models/Admin/Employee";

export const EMPLOYEE_COOKIE = "employee_session";

const THIRTY_DAYS_IN_SECONDS = 60 * 60 * 24 * 30;

function getSecret() {
  const secret = process.env.EMPLOYEE_SESSION_SECRET;
  if (!secret) {
    throw new Error("EMPLOYEE_SESSION_SECRET is missing in .env.local");
  }
  return new TextEncoder().encode(secret);
}

// Makes a signed token that contains the employee id
export async function createSessionToken(employeeId) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(employeeId))
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());
}

// Puts the token into an httpOnly cookie that lasts 30 days
export function setSessionCookie(response, token) {
  response.cookies.set(EMPLOYEE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: THIRTY_DAYS_IN_SECONDS,
  });
}

// Deletes the cookie (used by logout)
export function clearSessionCookie(response) {
  response.cookies.set(EMPLOYEE_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
}

// Removes the password hash before sending data to the browser
export function toPublicEmployee(employee) {
  const data = employee.toObject();
  delete data.passwordHash;
  return data;
}

// Checks the cookie and returns { employee, reason }.
// If employee is null, reason explains why.
export async function checkEmployeeSession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(EMPLOYEE_COOKIE)?.value;

    if (!token) {
      return { employee: null, reason: "No login cookie found." };
    }

    // 1. Check the token signature and expiry
    let payload;
    try {
      const result = await jwtVerify(token, getSecret());
      payload = result.payload;
    } catch (error) {
      return { employee: null, reason: "Login token is invalid: " + error.message };
    }

    // 2. Load the employee from MongoDB
    await dbConnect();
    const employee = await Employee.findById(payload.sub);

    if (!employee) {
      return { employee: null, reason: "No employee record matches this login." };
    }

    // 3. Block deactivated accounts right away
    if (employee.status !== "active") {
      return { employee: null, reason: "This account is inactive." };
    }

    return { employee: employee, reason: "" };
  } catch (error) {
    console.error("Employee session check crashed:", error);
    return { employee: null, reason: "Server error while checking login: " + error.message };
  }
}

// Returns only the employee (or null). Used by other server code.
export async function getCurrentEmployee() {
  const { employee } = await checkEmployeeSession();
  return employee;
}
