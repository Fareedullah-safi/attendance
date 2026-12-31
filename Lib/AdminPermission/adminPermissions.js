import { requireSuperAdmin } from "@/Lib/AdminPermission/requireSuperAdmin";

// All of the old permission checks now use the super-admin check.
// Each function returns:
// - ok and authorized: true or false, for either style of route
// - response: the error response to send back when not allowed
// - admin: the logged-in admin, when allowed

async function checkSuperAdmin() {
  const check = await requireSuperAdmin();

  if (!check.ok) {
    return {
      ok: false,
      authorized: false,
      response: check.response,
      admin: null,
    };
  }

  return {
    ok: true,
    authorized: true,
    response: null,
    admin: check.admin,
  };
}

export async function requireViewPermission() {
  return checkSuperAdmin();
}

export async function requireAddPermission() {
  return checkSuperAdmin();
}

export async function requireEditPermission() {
  return checkSuperAdmin();
}

export async function requireDeletePermission() {
  return checkSuperAdmin();
}
export { requireSuperAdmin };
