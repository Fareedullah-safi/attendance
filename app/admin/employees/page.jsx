"use client";

/*
  Employees page (UI and styling only).
  The logic (API calls, validation, state) is unchanged.
  Needs the a-fade, a-rise and a-pop animation classes from app/globals.css.
*/

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  IdCard,
  Loader2,
  Pencil,
  Plus,
  Search,
  SearchX,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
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
  shiftStart: "09:00", // 24-hour time, the same format the database uses
  shiftEnd: "17:00",
  graceMinutes: 15,
};

// The form is split into titled groups.
// Each field is one box. "wide" takes the full row. "options" makes a dropdown.
const FORM_GROUPS = [
  {
    title: "Personal",
    fields: [
      { key: "name", label: "Full name", placeholder: "Ahmad Karimi", wide: true },
      { key: "email", label: "Email", type: "email", placeholder: "name@company.com" },
      { key: "phone", label: "Phone", placeholder: "+93 700 000 000" },
    ],
  },
  {
    title: "Work",
    fields: [
      { key: "position", label: "Position", placeholder: "Senior Developer" },
      {
        key: "department",
        label: "Department",
        options: DEPARTMENTS.slice(1).map((dept) => ({ value: dept, label: dept })),
      },
      {
        key: "role",
        label: "Role",
        options: [
          { value: "employee", label: "Employee" },
          { value: "manager", label: "Manager" },
        ],
      },
      {
        key: "status",
        label: "Status",
        options: [
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ],
      },
    ],
  },
  {
    title: "Shift",
    fields: [
      { key: "shiftStart", label: "Shift start", type: "time" },
      { key: "shiftEnd", label: "Shift end", type: "time" },
      { key: "graceMinutes", label: "Grace minutes", type: "number" },
    ],
  },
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

// Colours for the status badge and the phone status dot
const STATUS_STYLES = {
  active: "bg-emerald-500/15 text-emerald-500",
  inactive: "bg-[var(--surface-soft)] text-[var(--muted)]",
};

const STATUS_DOT = {
  active: "bg-emerald-500",
  inactive: "bg-[var(--muted)]",
};

/*
  Input look (same blue as the rest of the project).
  - Base: a visible blue border and a soft blue outline, so the box is clear before hover.
  - Hover: the border becomes solid blue and a blue glow appears.
  - Focus: a stronger glow, so the active box is easy to see.
  - Error: a red border (see FIELD_ERROR).
*/
const FIELD_BASE =
  "w-full rounded-lg border bg-[var(--surface)] text-sm text-[var(--foreground)] outline-none transition-all duration-300 ease-out placeholder:text-[var(--muted)]";

const FIELD_NORMAL =
  "border-[var(--accent)]/60 shadow-[0_0_0_1px_var(--accent-soft)] hover:border-[var(--accent)] hover:shadow-[0_0_0_3px_var(--accent-soft),0_0_18px_-4px_var(--accent)] focus:border-[var(--accent)] focus:shadow-[0_0_0_4px_var(--accent-soft),0_0_22px_-4px_var(--accent)]";

const FIELD_ERROR =
  "border-red-500 shadow-[0_0_0_1px_rgba(239,68,68,0.25)] focus:border-red-500 focus:shadow-[0_0_0_4px_rgba(239,68,68,0.2)]";

const STYLES = {
  page: "a-fade flex min-h-0 flex-1 flex-col gap-3 sm:gap-4",
  title: "text-xl font-bold tracking-tight text-[var(--foreground)] sm:text-2xl",
  subtitle: "mt-0.5 text-sm text-[var(--muted)]",

  primaryButton:
    "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--button)] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[var(--button-hover)] hover:shadow-md active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60",
  secondaryButton:
    "inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-all duration-200 hover:bg-[var(--surface-soft)] active:scale-[0.97] disabled:opacity-60",
  dangerButton:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-red-600 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60",

  card: "rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm",

  statsGrid: "grid shrink-0 grid-cols-4 gap-2 sm:gap-3",
  statCard:
    "a-rise flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:px-4",
  statLabel: "truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]",
  statValue: "text-lg font-bold leading-tight tabular-nums text-[var(--foreground)] sm:text-xl",
  statIcon:
    "hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] sm:flex",

  toolbar:
    "flex shrink-0 flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm lg:flex-row lg:items-center",
  searchWrap: "relative shrink-0 lg:w-72",
  searchInput: `${FIELD_BASE} ${FIELD_NORMAL} py-2 pl-9 pr-3`,
  tabRow:
    "-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  tab: "shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-all duration-200 hover:text-[var(--foreground)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent)]",

  listCard:
    "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm",
  headerRow: `sticky top-0 z-10 hidden h-10 shrink-0 items-center gap-x-3 border-b border-[var(--border)] bg-[var(--surface-soft)] px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)] lg:grid ${COLUMNS}`,
  // Rows share the height equally, so all employees fit on screen
  rowsArea: "flex min-h-0 flex-1 flex-col overflow-y-auto",
  row: `grid ${COLUMNS} min-h-[56px] flex-1 items-center gap-x-3 border-t border-[var(--border)] px-4 transition-colors duration-200 first:border-t-0 hover:bg-[var(--accent-soft)]`,
  footer: "shrink-0 border-t border-[var(--border)] px-4 py-2.5 text-xs text-[var(--muted)]",

  errorBanner:
    "a-rise shrink-0 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500",

  formGroupTitle: "mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]",
  label: "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]",
  fieldError: "a-rise mt-1.5 text-xs text-red-500",
};

const ICON_BUTTON_BASE =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] transition-all duration-200 active:scale-95";

const ACTION_BUTTON = `${ICON_BUTTON_BASE} hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]`;

const DANGER_ACTION_BUTTON = `${ICON_BUTTON_BASE} hover:border-red-500 hover:bg-red-500/10 hover:text-red-500`;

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

// Returns the box classes. A red border is used when the field has an error.
function getFieldClass(hasError) {
  return `${FIELD_BASE} ${hasError ? FIELD_ERROR : FIELD_NORMAL} py-2.5 px-3`;
}

// Delay for list items, so they appear one after another
function getDelay(index, step = 40, max = 12) {
  return { animationDelay: `${Math.min(index, max) * step}ms` };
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

// Green for active, grey for inactive
function StatusBadge({ status, className = "" }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${STATUS_STYLES[status]} ${className}`}
    >
      {status}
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
    <span className="inline-flex items-center gap-1.5 text-sm capitalize">
      {role === "manager" && (
        <ShieldCheck size={SIZES.smallIcon} className="text-[var(--accent)]" />
      )}
      {role}
    </span>
  );
}

// Shows a red message box, or nothing when the message is empty
function ErrorBanner({ message }) {
  if (!message) return null;

  return (
    <p role="alert" className={STYLES.errorBanner}>
      {message}
    </p>
  );
}

// Message shown when the list has nothing to show
function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="a-rise flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
        <Icon size={22} />
      </span>
      <p className="font-semibold text-[var(--foreground)]">{title}</p>
      <p className="text-sm text-[var(--muted)]">{text}</p>
    </div>
  );
}

// Grey placeholder rows shown while the data loads
function LoadingRows() {
  return (
    <div aria-busy="true" className="flex flex-1 flex-col">
      <span className="sr-only">Loading employees</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="flex flex-1 items-center gap-3 border-t border-[var(--border)] px-4 first:border-t-0"
        >
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-[var(--surface-soft)]" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--surface-soft)]" />
            <div className="h-3 w-1/4 animate-pulse rounded bg-[var(--surface-soft)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Dropdown with a custom arrow. The native arrow is hidden.
function SelectBox({ wrapperClass = "", hasError = false, ...selectProps }) {
  return (
    <div className={`relative ${wrapperClass}`}>
      <select
        {...selectProps}
        className={`${getFieldClass(hasError)} cursor-pointer appearance-none pr-9`}
      />
      <ChevronDown
        size={SIZES.icon}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--accent)]"
      />
    </div>
  );
}

/* ============================================================
   4. LIST ROW
   ============================================================ */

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
        className={DANGER_ACTION_BUTTON}
      >
        <Trash2 size={SIZES.icon} />
      </button>
    </div>
  );
}

// One employee. On phones it shows name, status dot, and actions.
// On desktop it shows every column.
function EmployeeRow({ employee, index, actions }) {
  return (
    <div className={`a-rise ${STYLES.row}`} style={getDelay(index)}>
      {/* Employee (always visible) */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={employee.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--foreground)]">{employee.name}</p>
          <p className="truncate text-xs text-[var(--muted)]">{employee.email}</p>
          {/* Phones only: the desktop columns are hidden there, so show this line instead */}
          <p className="truncate text-xs text-[var(--muted)] lg:hidden">
            {employee.employeeCode} · {employee.department} ·{" "}
            <span className="capitalize">{employee.role}</span>
          </p>
        </div>
      </div>

      {/* Desktop columns */}
      <span className="hidden truncate font-mono text-xs text-[var(--muted)] lg:block">
        {employee.employeeCode}
      </span>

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
          className={`h-2.5 w-2.5 shrink-0 rounded-full lg:hidden ${STATUS_DOT[employee.status]}`}
        />
        <StatusBadge status={employee.status} className="hidden lg:inline-flex" />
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
    <header className="a-rise flex shrink-0 items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className={STYLES.title}>Employees</h1>
        <p className={STYLES.subtitle}>Manage staff accounts, roles and shifts.</p>
      </div>
      <button type="button" onClick={onAdd} className={STYLES.primaryButton}>
        <Plus size={SIZES.icon} />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add employee</span>
      </button>
    </header>
  );
}

function StatsRow({ stats }) {
  return (
    <div className={STYLES.statsGrid}>
      {stats.map(({ label, value, icon: Icon }, index) => (
        <div key={label} className={STYLES.statCard} style={getDelay(index, 60, 4)}>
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
          className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-[var(--accent)]"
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

      <SelectBox
        aria-label="Filter by status"
        wrapperClass="lg:w-44"
        value={status}
        onChange={(event) => onStatus(event.target.value)}
      >
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </SelectBox>
    </div>
  );
}

function EmployeeList({ rows, total, loading, actions }) {
  // While the list is loading from the API
  if (loading) return <LoadingRows />;

  // No employees in the database yet
  if (total === 0) {
    return (
      <EmptyState
        icon={UserPlus}
        title="No employees yet."
        text="Click Add employee to create the first account."
      />
    );
  }

  // Employees exist, but the search or filters hide them all
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No employees match your filters."
        text="Try a different search or department."
      />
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

      {rows.map((employee, index) => (
        <EmployeeRow key={employee._id} employee={employee} index={index} actions={actions} />
      ))}
    </>
  );
}

/* ============================================================
   6. DIALOGS
   ============================================================ */

// Shared dialog. On phones it slides up from the bottom.
function Dialog({
  title,
  description,
  icon: Icon,
  danger = false,
  onClose,
  width = "max-w-lg",
  children,
}) {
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

  const iconClass = danger
    ? "bg-red-500/10 text-red-500"
    : "bg-[var(--accent-soft)] text-[var(--accent)]";

  return (
    <div className="a-fade fixed inset-0 z-[600] flex items-end justify-center sm:items-center sm:p-4">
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
        className={`a-pop relative max-h-[90dvh] w-full ${width} overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-start gap-3">
          {Icon && (
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
            >
              <Icon size={SIZES.icon} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-[var(--foreground)]">{title}</h2>
            {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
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

// Shows the employee code. The server creates it, so it cannot be changed here.
function CodeChip({ code }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
        <IdCard size={SIZES.smallIcon} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase">
          Employee code
        </p>
        <p className="font-mono text-sm font-bold text-[var(--foreground)]">{code}</p>
      </div>
      <span className="ml-auto hidden text-xs text-[var(--muted)] sm:inline">
        Created automatically
      </span>
    </div>
  );
}

// One field in the form. It can be a text box or a dropdown.
function FormField({ field, value, error, onChange }) {
  const id = `emp-${field.key}`;
  const isNumber = field.type === "number";

  const control = field.options ? (
    <SelectBox id={id} value={value} onChange={onChange} hasError={Boolean(error)}>
      {field.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectBox>
  ) : (
    <input
      id={id}
      type={field.type ?? "text"}
      placeholder={field.placeholder}
      value={value}
      onChange={onChange}
      onWheel={isNumber ? blurOnWheel : undefined}
      min={isNumber ? 0 : undefined}
      aria-invalid={Boolean(error)}
      className={getFieldClass(Boolean(error))}
    />
  );

  return (
    <div className={field.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className={STYLES.label}>
        {field.label}
      </label>
      {control}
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

  return (
    <Dialog
      title={isEdit ? "Edit employee" : "Add employee"}
      description="Only super admins can create or change employee accounts."
      icon={isEdit ? Pencil : UserPlus}
      onClose={onClose}
      width="max-w-2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        {isEdit && <CodeChip code={employee.employeeCode} />}

        {FORM_GROUPS.map((group) => (
          <section key={group.title}>
            <h3 className={STYLES.formGroupTitle}>{group.title}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.fields.map((field) => (
                <FormField
                  key={field.key}
                  field={field}
                  value={form[field.key]}
                  error={errors[field.key]}
                  onChange={update(field.key)}
                />
              ))}
            </div>
          </section>
        ))}

        <ErrorBanner message={serverError} />

        <DialogFooter>
          <button type="button" onClick={onClose} className={STYLES.secondaryButton}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={`${STYLES.primaryButton} sm:min-w-36`}>
            {saving && <Loader2 size={SIZES.icon} className="animate-spin" />}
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
      icon={Trash2}
      danger
      onClose={onCancel}
      width="max-w-md"
    >
      <div className="mt-4 flex items-center gap-3 rounded-lg bg-[var(--surface-soft)] p-3">
        <Avatar name={employee.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{employee.name}</p>
          <p className="truncate font-mono text-xs text-[var(--muted)]">{employee.employeeCode}</p>
        </div>
      </div>

      <DialogFooter>
        <button type="button" onClick={onCancel} disabled={busy} className={STYLES.secondaryButton}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={STYLES.dangerButton}>
          {busy && <Loader2 size={SIZES.icon} className="animate-spin" />}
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
      } catch {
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
    } catch {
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
    } catch {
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
    } catch {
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
