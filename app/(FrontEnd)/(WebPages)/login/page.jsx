"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";
import ThemeToggle from "@/Lib/theme/ThemeToggle";

const MIN_PASSWORD_LENGTH = 8;

// Sends a POST request and always returns { ok, status, data }.
// If the server sends back something that is not JSON, we explain why
// instead of showing a general "Network error".
async function postJson(url, body) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    // Try to read JSON. If the server sent HTML, data stays null.
    let data = null;
    try {
      data = await res.json();
    } catch (error) {
      data = null;
    }

    if (!data) {
      if (res.status === 404) {
        return {
          ok: false,
          status: 404,
          data: {
            success: false,
            message: "API route not found (404). Check the folder path of the route file.",
          },
        };
      }
      return {
        ok: false,
        status: res.status,
        data: {
          success: false,
          message: `Server error (${res.status}). Check the terminal running npm run dev.`,
        },
      };
    }

    return { ok: res.ok, status: res.status, data: data };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: { success: false, message: "Cannot reach the server. Is npm run dev running?" },
    };
  }
}

export default function EmployeeAuthPage() {
  const router = useRouter();

  // "login" or "signup"
  const [mode, setMode] = useState("login");

  // Form values
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Message box. type is "error" (red) or "info" (blue)
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  // If the employee is already logged in, go straight to the dashboard
  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch("/api/admin/employee/me");
        if (res.ok) {
          router.replace("/employee");
        }
      } catch (error) {
        // Not logged in. Stay on this page.
      }
    }

    checkSession();
  }, [router]);

  function showError(text) {
    setMessage({ type: "error", text: text });
  }

  function showInfo(text) {
    setMessage({ type: "info", text: text });
  }

  // Switches tabs and clears the form fields
  function switchMode(nextMode) {
    setMode(nextMode);
    setMessage({ type: "", text: "" });
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  // Log in
  async function handleLogin() {
    if (!email.trim()) {
      showError("Please enter your email.");
      return;
    }
    if (!password) {
      showError("Please enter your password.");
      return;
    }

    const result = await postJson("/api/admin/employees/login", {
      email: email,
      password: password,
    });

    if (!result.ok) {
      showError(result.data.message);
      return;
    }

    // The admin added this email, but no password exists yet.
    // Send the employee to the sign up tab.
    if (result.data.needsPassword) {
      switchMode("signup");
      showInfo("Your account is ready. Create a password to finish signing up.");
      return;
    }

    router.push("/employee");
  }

  // Sign up (first password)
  async function handleSignup() {
    if (!email.trim()) {
      showError("Please enter your email.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      showError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      showError("Passwords do not match.");
      return;
    }

    const result = await postJson("/api/admin/employees/set-password", {
      email: email,
      password: password,
      confirmPassword: confirmPassword,
    });

    if (!result.ok) {
      // 409 means the password already exists, so the employee should log in
      if (result.status === 409) {
        switchMode("login");
        showInfo("You already have a password. Please log in.");
        return;
      }
      showError(result.data.message);
      return;
    }

    router.push("/employee");
  }

  // Runs when the form is submitted
  async function handleSubmit(event) {
    event.preventDefault();
    setMessage({ type: "", text: "" });
    setLoading(true);

    try {
      if (mode === "login") {
        await handleLogin();
      } else {
        await handleSignup();
      }
    } finally {
      setLoading(false);
    }
  }

  const isSignup = mode === "signup";

  // Tab button style: the active tab looks raised
  function tabClass(active) {
    return `rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
      active
        ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm"
        : "text-[var(--muted)] hover:text-[var(--foreground)]"
    }`;
  }

  return (
    <div className="admin-root relative flex min-h-dvh items-center justify-center p-4">
      {/* Dark and light mode button in the top-right corner */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="a-card w-full max-w-sm p-6">
        {/* Heading */}
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            {isSignup ? <UserPlus size={22} /> : <LogIn size={22} />}
          </div>
          <h1 className="a-title text-xl">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="a-muted mt-1 text-sm">
            {isSignup
              ? "Your admin must register your email first."
              : "Log in with your work email."}
          </p>
        </div>

        {/* Login / Sign up tabs */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-[var(--surface-soft)] p-1">
          <button
            type="button"
            aria-pressed={!isSignup}
            onClick={() => switchMode("login")}
            className={tabClass(!isSignup)}
          >
            Log in
          </button>
          <button
            type="button"
            aria-pressed={isSignup}
            onClick={() => switchMode("signup")}
            className={tabClass(isSignup)}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {/* Email */}
          <div>
            <label htmlFor="auth-email" className="a-lab mb-1 block">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              className="a-inp w-full py-2 text-sm"
            />
          </div>

          {/* Password */}
          <div>
            <label htmlFor="auth-password" className="a-lab mb-1 block">
              {isSignup ? "Create password" : "Password"}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isSignup ? "At least 8 characters" : ""}
                className="a-inp w-full py-2 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((show) => !show)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Confirm password (sign up only) */}
          {isSignup && (
            <div>
              <label htmlFor="auth-confirm" className="a-lab mb-1 block">
                Confirm password
              </label>
              <input
                id="auth-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="a-inp w-full py-2 text-sm"
              />
            </div>
          )}

          {/* Message box */}
          {message.text && (
            <p
              role="alert"
              className={
                message.type === "error"
                  ? "rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500"
                  : "rounded-lg border border-[var(--border)] bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent)]"
              }
            >
              {message.text}
            </p>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="a-btn inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : isSignup ? (
              <UserPlus size={16} />
            ) : (
              <LogIn size={16} />
            )}
            {loading ? "Please wait..." : isSignup ? "Create account" : "Log in"}
          </button>
        </form>

        {/* Help text under the form */}
        <p className="a-muted mt-5 text-center text-xs">
          {isSignup
            ? "Not registered? Ask your admin to add your email."
            : "Forgot your password? Contact your admin."}
        </p>
      </div>
    </div>
  );
}
