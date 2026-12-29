// app/admin/employees/page.jsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";

/* ============================================================
   1. SETTINGS
   ============================================================ */

// Departments shown in the filter tabs ("All" is for filtering only)
const DEPARTMENTS = ["All", "Engineering", "Design", "Sales", "Marketing", "Finance", "HR"];

// Starting values for the add form
const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  department: "Engineering",
  position: "",
  role: "employee",
  status: "active",
  shiftStart: "09:00", // 24-hour time, same format the database uses
  shiftEnd: "17:00",
  graceMinutes: 15,
};

// Fields shown as text boxes in the form.
// "wide" makes the field take the full row.
const FORM_FIELDS = [
  { key: "name", label: "Full name", placeholder: "Ahmad Karimi", wide: true },
  { key: "email", label: "Email", type: "email", placeholder: "name@company.com" },
  { key: "phone", label: "Phone", placeholder: "+93 700 000 000" },
  { key: "position", label: "Position", placeholder: "Senior Developer" },
  { key: "shiftStart", label: "Shift start", type: "time" },
  { key: "shiftEnd", label: "Shift end", type: "time" },
  { key: "graceMinutes", label: "Grace minutes", type: "number" },
];

const SIZES = {
  icon: 16,
  smallIcon: 14,
  avatar: "h-9 w-9 text-xs",
};

// Column layout. The header and every row use these same columns, so they line up.
// Phones: 2 columns (employee | status + actions).
// Desktop (1024px and up): 6 columns.
const COLUMNS =
  "grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,2.4fr)_100px_minmax(0,1.6fr)_minmax(0,1.1fr)_100px_120px]";

const STYLES = {
  page: "flex min-h-0 flex-1 flex-col gap-3",
  title: "a-title text-xl sm:text-2xl",
  subtitle: "a-muted mt-0.5 text-sm",
  addButton: "a-btn inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm",
  secondaryButton:
    "inline-flex items-center justify-center rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-soft)]",
  dangerButton:
    "inline-flex items-center justify-center rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-60",

  statsGrid: "grid shrink-0 grid-cols-4 gap-2 sm:gap-3",
  statCard: "a-card flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4",
  statLabel: "truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]",
  statValue: "text-lg font-semibold leading-tight sm:text-xl",
  statIcon:
    "hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] sm:flex",

  toolbar: "a-card flex shrink-0 flex-col gap-3 p-3 lg:flex-row lg:items-center",
  searchWrap: "relative shrink-0 lg:w-72",
  searchInput: "a-inp w-full py-2 pl-9 text-sm",
  tabRow:
    "-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  tab: "a-tab shrink-0 whitespace-nowrap px-3 py-1.5 text-xs",
  statusSelect: "a-inp w-full py-2 text-sm lg:w-40",

  listCard: "a-card flex min-h-0 flex-1 flex-col overflow-hidden",
  headerRow: `hidden h-10 shrink-0 items-center gap-x-3 bg-[var(--surface-soft)] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)] lg:grid ${COLUMNS}`,
  // Rows share the height equally, so all employees fit on screen.
  rowsArea: "flex min-h-0 flex-1 flex-col overflow-y-auto",
  row: `grid ${COLUMNS} flex-1 min-h-[56px] items-center gap-x-3 border-t border-[var(--border)] px-4 transition-colors first:border-t-0 hover:bg-[var(--accent-soft)]`,
  footer: "shrink-0 border-t border-[var(--border)] px-4 py-2 text-xs text-[var(--muted)]",

  label: "a-lab mb-1 block",
  input: "a-inp w-full py-2 text-sm",
  inputError: "border-red-500",
  fieldError: "mt-1 text-xs text-red-500",
  danger: "text-red-500 hover:bg-red-500/10",
};

const ACTION_BUTTON =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-soft)]";

/* ============================================================
   2. HELPERS
   ============================================================ */

// "Ahmad Karimi" -> "AK"
function getInitials(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

// Checks the form. Returns an object with one message per wrong field.
// An empty object means the form is valid.
function validateForm(form) {
  const errors = {};

  if (!String(form.name || "").trim()) {
    errors.name = "Name is required.";
  }
  if (!/^\S+@\S+\.\S+$/.test(String(form.email || "").trim())) {
    errors.email = "Enter a valid email.";
  }
  if (!String(form.position || "").trim()) {
    errors.position = "Position is required.";
  }
  if (!form.shiftStart) {
    errors.shiftStart = "Choose a start time.";
  }
  if (!form.shiftEnd) {
    errors.shiftEnd = "Choose an end time.";
  }
  if (form.graceMinutes === "" || Number(form.graceMinutes) < 0) {
    errors.graceMinutes = "Enter 0 or more minutes.";
  }

  return errors;
}

// Builds the data we send to the API.
// Only these fields are sent. The server creates employeeCode.
function buildPayload(form) {
  return {
    name: String(form.name || "").trim(),
    email: String(form.email || "")
      .trim()
      .toLowerCase(),
    phone: String(form.phone || "").trim(),
    department: form.department,
    position: String(form.position || "").trim(),
    role: form.role,
    status: form.status,
    shiftStart: form.shiftStart,
    shiftEnd: form.shiftEnd,
    graceMinutes: Number(form.graceMinutes),
  };
}

// Filters the list by search text, department, and status
function filterEmployees(list, { search, department, status }) {
  const q = search.trim().toLowerCase();

  return list.filter((e) => {
    const text = `${e.name} ${e.email} ${e.employeeCode} ${e.position}`.toLowerCase();
    const matchesSearch = text.includes(q);
    const matchesDepartment = department === "All" || e.department === department;
    const matchesStatus = status === "all" || e.status === status;
    return matchesSearch && matchesDepartment && matchesStatus;
  });
}

// Numbers shown in the four stat cards
function getStats(list) {
  return [
    { label: "Total", value: list.length, icon: Users },
    { label: "Active", value: list.filter((e) => e.status === "active").length, icon: UserCheck },
    { label: "Inactive", value: list.filter((e) => e.status === "inactive").length, icon: UserX },
    {
      label: "Managers",
      value: list.filter((e) => e.role === "manager").length,
      icon: ShieldCheck,
    },
  ];
}

// Stops a number input from changing its value when the mouse wheel moves.
// Removing focus means the wheel scrolls the page instead.
function blurOnWheel(event) {
  event.currentTarget.blur();
}

/* ============================================================
   3. SMALL COMPONENTS
   ============================================================ */

function Badge({ active, className = "", children }) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
          : "bg-[var(--surface-soft)] text-[var(--muted)]"
      } ${className}`}
    >
      {children}
    </span>
  );
}

function Avatar({ name }) {
  return (
    <span
      className={`${SIZES.avatar} flex shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] font-bold text-[var(--accent)]`}
    >
      {getInitials(name)}
    </span>
  );
}

function RoleLabel({ role }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm capitalize">
      {role === "manager" && (
        <ShieldCheck size={SIZES.smallIcon} className="text-[var(--accent)]" />
      )}
      {role}
    </span>
  );
}

// Edit, activate or deactivate, and delete. Icon buttons only.
function RowActions({ employee, onEdit, onToggle, onDelete }) {
  const isActive = employee.status === "active";
  const ToggleIcon = isActive ? UserX : UserCheck;
  const toggleLabel = isActive ? "Deactivate" : "Activate";

  return (
    <div className="flex shrink-0 items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={() => onEdit(employee)}
        aria-label={`Edit ${employee.name}`}
        title="Edit"
        className={ACTION_BUTTON}
      >
        <Pencil size={SIZES.icon} />
      </button>
      <button
        type="button"
        onClick={() => onToggle(employee)}
        aria-label={`${toggleLabel} ${employee.name}`}
        title={toggleLabel}
        className={ACTION_BUTTON}
      >
        <ToggleIcon size={SIZES.icon} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(employee)}
        aria-label={`Delete ${employee.name}`}
        title="Delete"
        className={`${ACTION_BUTTON} ${STYLES.danger}`}
      >
        <Trash2 size={SIZES.icon} />
      </button>
    </div>
  );
}

// Shows a red message box, or nothing when the message is empty
function ErrorBanner({ message }) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className="shrink-0 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500"
    >
      {message}
    </p>
  );
}

/* ============================================================
   4. LIST ROW
   ============================================================ */

// One employee. On phones it shows name, status dot, and actions.
// On desktop it shows every column.
function EmployeeRow({ employee, actions }) {
  const isActive = employee.status === "active";

  return (
    <div className={STYLES.row}>
      {/* Employee (always visible) */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={employee.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{employee.name}</p>
          <p className="truncate text-xs text-[var(--muted)]">{employee.email}</p>
          {/* Phones only: the desktop columns are hidden there, so show this line instead */}
          <p className="truncate text-xs text-[var(--muted)] lg:hidden">
            {employee.employeeCode} · {employee.department} ·{" "}
            <span className="capitalize">{employee.role}</span>
          </p>
        </div>
      </div>

      {/* Desktop columns */}
      <span className="hidden truncate font-mono text-xs lg:block">{employee.employeeCode}</span>

      <div className="hidden min-w-0 lg:block">
        <p className="truncate text-sm">{employee.department}</p>
        <p className="truncate text-xs text-[var(--muted)]">{employee.position}</p>
      </div>

      <div className="hidden lg:block">
        <RoleLabel role={employee.role} />
      </div>

      {/* Phones: status dot and actions sit together on the right.
          Desktop (lg:contents): these become the last two grid columns. */}
      <div className="flex items-center gap-2 lg:contents">
        <span
          aria-label={employee.status}
          title={employee.status}
          className={`h-2.5 w-2.5 shrink-0 rounded-full lg:hidden ${
            isActive ? "bg-emerald-500" : "bg-[var(--muted)]"
          }`}
        />
        <Badge active={isActive} className="hidden lg:inline-flex">
          {employee.status}
        </Badge>
        <RowActions employee={employee} {...actions} />
      </div>
    </div>
  );
}

/* ============================================================
   5. PAGE SECTIONS
   ============================================================ */

function PageHeader({ onAdd }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className={STYLES.title}>Employees</h1>
        <p className={STYLES.subtitle}>Manage staff accounts, roles and shifts.</p>
      </div>
      <button type="button" onClick={onAdd} className={STYLES.addButton}>
        <Plus size={SIZES.icon} />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add employee</span>
      </button>
    </div>
  );
}

function StatsRow({ stats }) {
  return (
    <div className={STYLES.statsGrid}>
      {stats.map(({ label, value, icon: Icon }) => (
        <div key={label} className={STYLES.statCard}>
          <div className="min-w-0">
            <p className={STYLES.statLabel}>{label}</p>
            <p className={STYLES.statValue}>{value}</p>
          </div>
          <span className={STYLES.statIcon}>
            <Icon size={SIZES.icon} />
          </span>
        </div>
      ))}
    </div>
  );
}

function Toolbar({ search, onSearch, department, onDepartment, status, onStatus }) {
  return (
    <div className={STYLES.toolbar}>
      <div className={STYLES.searchWrap}>
        <Search
          size={SIZES.smallIcon}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--muted)]"
        />
        <label htmlFor="employee-search" className="sr-only">
          Search employees
        </label>
        <input
          id="employee-search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search name, email, code..."
          className={STYLES.searchInput}
        />
      </div>

      <div className={STYLES.tabRow}>
        {DEPARTMENTS.map((dept) => (
          <button
            key={dept}
            type="button"
            aria-pressed={department === dept}
            onClick={() => onDepartment(dept)}
            className={STYLES.tab}
          >
            {dept}
          </button>
        ))}
      </div>

      <select
        aria-label="Filter by status"
        value={status}
        onChange={(event) => onStatus(event.target.value)}
        className={STYLES.statusSelect}
      >
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>
  );
}

function EmployeeList({ rows, total, loading, actions }) {
  // While the list is loading from the API
  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-[var(--muted)]">
        <Loader2 size={SIZES.icon} className="animate-spin" />
        <p>Loading employees...</p>
      </div>
    );
  }

  // No employees in the database yet
  if (total === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <p className="font-semibold">No employees yet.</p>
        <p className="a-muted mt-1 text-sm">Click Add employee to create the first account.</p>
      </div>
    );
  }

  // Employees exist, but the search or filters hide them all
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <p className="font-semibold">No employees match your filters.</p>
        <p className="a-muted mt-1 text-sm">Try a different search or department.</p>
      </div>
    );
  }

  return (
    <>
      <div className={STYLES.headerRow}>
        <span>Employee</span>
        <span>Code</span>
        <span>Department</span>
        <span>Role</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </div>

      {rows.map((employee) => (
        <EmployeeRow key={employee._id} employee={employee} actions={actions} />
      ))}
    </>
  );
}

/* ============================================================
   6. DIALOGS
   ============================================================ */

// Shared dialog. On phones it slides up from the bottom.
function Dialog({ title, description, onClose, width = "max-w-lg", children }) {
  // Keep the latest onClose in a ref so the Escape listener is attached only once.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") onCloseRef.current();
    }

    const previousOverflow = document.body.style.overflow;
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[600] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[90dvh] w-full ${width} overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.18)] sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="a-title text-lg">{title}</h2>
            {description && <p className="a-muted mt-1 text-sm">{description}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className={ACTION_BUTTON}>
            <X size={SIZES.icon} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

// Footer buttons. On phones the first button sits at the bottom, so Cancel goes first.
function DialogFooter({ children }) {
  return (
    <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:justify-end">
      {children}
    </div>
  );
}

// A label, the input, and an error message under it
function Field({ id, label, error, wide = false, children }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className={STYLES.label}>
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className={STYLES.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}

// Add or edit form. It calls onSave and waits for the result.
function EmployeeForm({ employee, onClose, onSave }) {
  const isEdit = Boolean(employee);
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, ...employee }));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  // Returns a function that updates one field of the form
  const update = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    // 1. Check the fields in the browser first
    const found = validateForm(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // 2. Send to the parent page, which calls the API
    setSaving(true);
    const result = await onSave(buildPayload(form));
    setSaving(false);

    // 3. If the API said no (for example, the email already exists), show why
    if (!result.ok) {
      setServerError(result.message);
    }
  }

  const inputClass = (key) => `${STYLES.input} ${errors[key] ? STYLES.inputError : ""}`;

  return (
    <Dialog
      title={isEdit ? "Edit employee" : "Add employee"}
      description="Only super admins can create or change employee accounts."
      onClose={onClose}
      width="max-w-2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="mt-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {/* The code is made by the server, so it is only shown when editing */}
          {isEdit && (
            <div className="rounded-lg bg-[var(--surface-soft)] px-3 py-2 text-sm sm:col-span-2">
              <span className="a-muted">Employee code: </span>
              <span className="font-mono font-semibold">{employee.employeeCode}</span>
            </div>
          )}

          {FORM_FIELDS.map((field) => (
            <Field
              key={field.key}
              id={`emp-${field.key}`}
              label={field.label}
              error={errors[field.key]}
              wide={field.wide}
            >
              <input
                id={`emp-${field.key}`}
                type={field.type ?? "text"}
                placeholder={field.placeholder}
                value={form[field.key]}
                onChange={update(field.key)}
                onWheel={field.type === "number" ? blurOnWheel : undefined}
                min={field.type === "number" ? 0 : undefined}
                aria-invalid={Boolean(errors[field.key])}
                className={inputClass(field.key)}
              />
            </Field>
          ))}

          <Field id="emp-department" label="Department">
            <select
              id="emp-department"
              value={form.department}
              onChange={update("department")}
              className={STYLES.input}
            >
              {DEPARTMENTS.slice(1).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </Field>

          <Field id="emp-role" label="Role">
            <select
              id="emp-role"
              value={form.role}
              onChange={update("role")}
              className={STYLES.input}
            >
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
            </select>
          </Field>

          <Field id="emp-status" label="Status">
            <select
              id="emp-status"
              value={form.status}
              onChange={update("status")}
              className={STYLES.input}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        </div>

        <div className="mt-4">
          <ErrorBanner message={serverError} />
        </div>

        <DialogFooter>
          <button type="button" onClick={onClose} className={STYLES.secondaryButton}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`${STYLES.addButton} justify-center disabled:opacity-60`}
          >
            {saving ? "Saving..." : isEdit ? "Save changes" : "Add employee"}
          </button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

// Asks before deleting an employee
function DeleteDialog({ employee, busy, onCancel, onConfirm }) {
  return (
    <Dialog
      title={`Delete ${employee.name}?`}
      description="This permanently deletes the employee record. This cannot be undone."
      onClose={onCancel}
      width="max-w-md"
    >
      <DialogFooter>
        <button type="button" onClick={onCancel} disabled={busy} className={STYLES.secondaryButton}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={STYLES.dangerButton}>
          {busy ? "Deleting..." : "Delete"}
        </button>
      </DialogFooter>
    </Dialog>
  );
}

/* ============================================================
   7. PAGE (state and API calls)
   ============================================================ */

export default function EmployeesPage() {
  // Data from the database
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  // Search and filters
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [status, setStatus] = useState("all");

  // Dialogs
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // 1. Load all employees when the page opens
  useEffect(() => {
    async function loadEmployees() {
      try {
        const res = await fetch("/api/admin/employees");
        const data = await res.json();

        if (!res.ok || !data.success) {
          setPageError(data.message || "Could not load employees.");
          return;
        }

        setEmployees(data.employees);
      } catch (error) {
        setPageError("Network error. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    }

    loadEmployees();
  }, []);

  // 2. Filtered list and stat numbers, recalculated only when the data changes
  const visible = useMemo(
    () => filterEmployees(employees, { search, department, status }),
    [employees, search, department, status]
  );

  const stats = useMemo(() => getStats(employees), [employees]);

  // 3. Open and close dialogs
  function openAdd() {
    setPageError("");
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(employee) {
    setPageError("");
    setEditing(employee);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  // 4. Save: create a new employee (POST) or update one (PATCH)
  async function saveEmployee(payload) {
    const isEdit = Boolean(editing);
    const url = isEdit ? `/api/admin/employees/${editing._id}` : "/api/admin/employees";
    const method = isEdit ? "PATCH" : "POST";

    try {
      const res = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        return { ok: false, message: data.message || "Could not save the employee." };
      }

      // Put the saved employee into the list on the screen
      if (isEdit) {
        setEmployees((list) => list.map((e) => (e._id === editing._id ? data.employee : e)));
      } else {
        setEmployees((list) => [data.employee, ...list]);
      }

      closeForm();
      return { ok: true };
    } catch (error) {
      return { ok: false, message: "Network error. Please try again." };
    }
  }

  // 5. Activate or deactivate one employee (PATCH with only the status)
  async function toggleStatus(employee) {
    const nextStatus = employee.status === "active" ? "inactive" : "active";
    setPageError("");

    try {
      const res = await fetch(`/api/admin/employees/${employee._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setPageError(data.message || "Could not change the status.");
        return;
      }

      setEmployees((list) => list.map((e) => (e._id === employee._id ? data.employee : e)));
    } catch (error) {
      setPageError("Network error. Please try again.");
    }
  }

  // 6. Delete the employee chosen in the delete dialog
  async function confirmDelete() {
    const target = deleting;
    setDeleteBusy(true);
    setPageError("");

    try {
      const res = await fetch(`/api/admin/employees/${target._id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setPageError(data.message || "Could not delete the employee.");
        return;
      }

      setEmployees((list) => list.filter((e) => e._id !== target._id));
      setDeleting(null);
    } catch (error) {
      setPageError("Network error. Please try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  // Passed to every row
  const actions = {
    onEdit: openEdit,
    onToggle: toggleStatus,
    onDelete: setDeleting,
  };

  return (
    <div className={STYLES.page}>
      <PageHeader onAdd={openAdd} />

      <StatsRow stats={stats} />

      <ErrorBanner message={pageError} />

      <Toolbar
        search={search}
        onSearch={setSearch}
        department={department}
        onDepartment={setDepartment}
        status={status}
        onStatus={setStatus}
      />

      {/* This card fills the rest of the screen. Its rows share the height equally. */}
      <section className={STYLES.listCard}>
        <div className={STYLES.rowsArea}>
          <EmployeeList
            rows={visible}
            total={employees.length}
            loading={loading}
            actions={actions}
          />
        </div>

        <div className={STYLES.footer}>
          Showing {visible.length} of {employees.length} employees
        </div>
      </section>

      {formOpen && (
        <EmployeeForm
          key={editing?._id ?? "new"}
          employee={editing}
          onClose={closeForm}
          onSave={saveEmployee}
        />
      )}

      {deleting && (
        <DeleteDialog
          employee={deleting}
          busy={deleteBusy}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
