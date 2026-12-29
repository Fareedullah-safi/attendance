"use client";

import axios from "axios";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  DatabaseBackup,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  X,
} from "lucide-react";

/* ============================================================
   1. SETTINGS
   ============================================================ */

const SUPER_ADMIN_ROLE = "super-admin";
const THEME_STORAGE_KEY = "oxin_theme";

// Sizes. Change a class here to resize the shell.
const SIZES = {
  sidebarWidth: "w-56", // sidebar width (desktop)
  sidebarOffset: "lg:pl-56", // must match sidebarWidth
  header: "h-14", // top bar height
  avatar: "h-8 w-8 text-xs", // profile picture in the top bar
  avatarLarge: "h-12 w-12 text-sm", // profile picture inside the menu
  logo: "h-7 max-w-[130px]", // logo image (only if a logo is set)
  icon: 16, // icon size in px
  smallIcon: 14,
};

// Shared class names.
const STYLES = {
  iconButton:
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-soft)]",
  navItem: "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
  navActive: "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]",
  navIdle: "text-[var(--foreground)] hover:bg-[var(--surface-soft)]",
  navGroupTitle: "a-lab px-3 pb-1.5 text-[11px]",
  menuItem:
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-[var(--foreground)] hover:bg-[var(--surface-soft)]",
  viewLink:
    "hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--surface-soft)] sm:inline-flex",
  dropdown: "a-card absolute right-0 top-full z-[320] mt-2 w-56 p-2",
  searchDropdown:
    "a-card absolute left-0 right-0 top-full z-[320] mt-2 max-h-72 overflow-y-auto p-1.5",
};

// Navigation. To add a page, add an item here.
// superAdminOnly: true hides the item from other admins.
const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Contact Messages", href: "/admin/messages", icon: MessageSquare },
      { label: "Employees", href: "/admin/employees", icon: Users, superAdminOnly: true },
      { label: "Admin Management", href: "/admin/adminusersmanagment", icon: ShieldCheck },
      { label: "My Profile & Settings", href: "/admin/adminusers", icon: UserCog },
      { label: "Backup Manager", href: "/admin/backup-data-manager", icon: DatabaseBackup },
    ],
  },
];

const EMPTY_ADMIN = { uid: "", name: "Administrator", email: "", image: "", role: "" };
const DEFAULT_BRAND = { name: "Admin", logo: "" };

/* ============================================================
   2. HELPERS
   ============================================================ */

function cleanText(value) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

function getBrand(raw) {
  return {
    name: cleanText(raw?.name) || DEFAULT_BRAND.name,
    logo: cleanText(raw?.logo),
  };
}

function getInitial(name) {
  return (name || "A").trim().charAt(0).toUpperCase();
}

// Returns the navigation groups filtered by role and search text.
function filterNavigation(query, isSuperAdmin) {
  const q = query.trim().toLowerCase();

  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.superAdminOnly && !isSuperAdmin) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q);
    }),
  })).filter((group) => group.items.length > 0);
}

function isActivePath(pathname, href) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/* ============================================================
   3. DATA HOOKS
   ============================================================ */

// Loads the logged-in admin, then the profile name and picture.
function useAdminSession() {
  const [admin, setAdmin] = useState(EMPTY_ADMIN);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data } = await axios.get("/api/admin/adminusers/session", {
          withCredentials: true,
        });
        if (!active) return;

        if (!data?.success || !data?.admin) {
          setStatus("error");
          return;
        }

        const base = {
          uid: data.admin.uid || data.admin.UID || "",
          name: data.admin.name || EMPTY_ADMIN.name,
          email: data.admin.email || "",
          image: data.admin.image || "",
          role: data.admin.role || "",
        };
        setAdmin(base);
        setStatus("ready");

        // Profile is optional. If it fails, the session data stays.
        try {
          const res = await axios.get("/api/admin/adminusers/profile", {
            params: { UID: base.uid },
            withCredentials: true,
          });
          const profile = res.data?.profile || res.data?.data;
          if (active && profile) {
            setAdmin((prev) => ({
              ...prev,
              name: profile.name || prev.name,
              image: profile.imageUrl || prev.image,
            }));
          }
        } catch {
          // Keep the session data.
        }
      } catch {
        if (active) setStatus("error");
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  return { admin, status };
}

// Loads the site name and logo. Refreshes on focus and after "site:saved".
function useSiteBrand() {
  const [brand, setBrand] = useState(DEFAULT_BRAND);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data } = await axios.get("/api/site");
        if (active && data?.brand) setBrand(getBrand(data.brand));
      } catch {
        // Keep the default brand.
      }
    }

    load();
    window.addEventListener("focus", load);
    window.addEventListener("site:saved", load);

    return () => {
      active = false;
      window.removeEventListener("focus", load);
      window.removeEventListener("site:saved", load);
    };
  }, []);

  return brand;
}

// Light/dark theme, saved in localStorage and applied to <html data-theme>.
function useTheme() {
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    setTheme(saved === "dark" ? "dark" : "light");
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }

  return { theme, toggleTheme };
}

/* ============================================================
   4. SMALL COMPONENTS
   ============================================================ */

// Shows the logo if one is set. Otherwise shows only the site name.
function Brand({ brand }) {
  if (brand.logo) {
    return (
      <img src={brand.logo} alt={brand.name} className={`${SIZES.logo} w-auto object-contain`} />
    );
  }
  return <span className="truncate font-serif text-base font-semibold">{brand.name}</span>;
}

function Avatar({ src, name, sizeClass }) {
  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] font-semibold text-[var(--accent)]`}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span>{getInitial(name)}</span>
      )}
    </div>
  );
}

function NavLink({ item, active, onNavigate }) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`${STYLES.navItem} ${active ? STYLES.navActive : STYLES.navIdle}`}
    >
      <Icon size={SIZES.icon} className="shrink-0" />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function Sidebar({ open, onClose, brand, groups, pathname, query, onQueryChange }) {
  return (
    <>
      {/* Dark overlay on mobile */}
      {open && <div className="fixed inset-0 z-[350] bg-black/40 lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-[400] flex flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-transform duration-300 lg:translate-x-0 ${SIZES.sidebarWidth} ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <Brand brand={brand} />
          <button
            type="button"
            className={`${STYLES.iconButton} lg:hidden`}
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={SIZES.icon} />
          </button>
        </div>

        {/* Search */}
        <div className="shrink-0 p-3">
          <div className="relative">
            <Search
              size={SIZES.smallIcon}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              id="admin-sidebar-search"
              type="search"
              placeholder="Search pages..."
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              className="a-inp w-full py-2 pl-9 text-sm"
            />
          </div>
        </div>

        {/* Navigation */}
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2 pb-4">
          {groups.map((group) => (
            <div key={group.title}>
              <p className={STYLES.navGroupTitle}>{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    active={isActivePath(pathname, item.href)}
                    onNavigate={onClose}
                  />
                ))}
              </div>
            </div>
          ))}

          {groups.length === 0 && <p className="a-muted px-3 text-sm">No matching pages.</p>}
        </nav>
      </aside>
    </>
  );
}

function ProfileMenu({ admin, onLogout }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative" data-admin-profile>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[var(--surface-soft)]"
      >
        <Avatar src={admin.image} name={admin.name} sizeClass={SIZES.avatar} />
        <div className="hidden text-left md:block">
          <p className="max-w-[140px] truncate text-sm font-semibold leading-tight">{admin.name}</p>
          <p className="a-muted max-w-[140px] truncate text-xs leading-tight">{admin.role}</p>
        </div>
      </button>

      {open && (
        <div className={STYLES.dropdown}>
          <div className="flex flex-col items-center gap-1.5 border-b border-[var(--border)] px-3 pb-3 pt-2">
            <Avatar src={admin.image} name={admin.name} sizeClass={SIZES.avatarLarge} />
            <p className="max-w-full truncate text-sm font-semibold">{admin.name}</p>
            <p className="a-muted max-w-full truncate text-xs">{admin.email}</p>
          </div>

          <div className="pt-2">
            <Link
              href="/admin/adminusers"
              onClick={() => setOpen(false)}
              className={STYLES.menuItem}
            >
              <UserCog size={SIZES.smallIcon} />
              My Profile
            </Link>
            <button type="button" onClick={onLogout} className={STYLES.menuItem}>
              <LogOut size={SIZES.smallIcon} />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FullScreenMessage({ children }) {
  return <div className="admin-root flex h-dvh items-center justify-center p-6">{children}</div>;
}

/* ============================================================
   5. MAIN SHELL
   ============================================================ */

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const { admin, status } = useAdminSession();
  const brand = useSiteBrand();
  const { theme, toggleTheme } = useTheme();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [headerQuery, setHeaderQuery] = useState("");

  const isSuperAdmin = admin.role === SUPER_ADMIN_ROLE;

  const sidebarGroups = useMemo(
    () => filterNavigation(sidebarQuery, isSuperAdmin),
    [sidebarQuery, isSuperAdmin]
  );

  const headerResults = useMemo(
    () => filterNavigation(headerQuery, isSuperAdmin).flatMap((group) => group.items),
    [headerQuery, isSuperAdmin]
  );

  async function handleLogout() {
    try {
      await axios.post("/api/admin/adminusers/logout", {}, { withCredentials: true });
    } catch {
      // Redirect even if the request fails.
    }
    window.location.replace("/adminLogin");
  }

  if (status === "loading") {
    return (
      <FullScreenMessage>
        <div className="a-card flex items-center gap-3 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="a-muted">Loading admin panel...</span>
        </div>
      </FullScreenMessage>
    );
  }

  if (status === "error") {
    return (
      <FullScreenMessage>
        <div className="a-card max-w-sm p-6 text-center">
          <h1 className="a-title text-xl">Session expired</h1>
          <p className="a-muted mt-2 text-sm">Please sign in again to continue.</p>
          <Link
            href="/adminLogin"
            className="mt-5 inline-flex rounded-lg bg-[var(--button)] px-5 py-2 text-sm font-medium text-white hover:bg-[var(--button-hover)]"
          >
            Go to login
          </Link>
        </div>
      </FullScreenMessage>
    );
  }

  return (
    // The shell is exactly one screen tall. Only <main> scrolls.
    <div className="admin-root h-dvh overflow-hidden">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        brand={brand}
        groups={sidebarGroups}
        pathname={pathname}
        query={sidebarQuery}
        onQueryChange={setSidebarQuery}
      />

      <div className={`flex h-dvh flex-col ${SIZES.sidebarOffset}`}>
        {/* Top bar */}
        <header
          className={`flex ${SIZES.header} shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4`}
        >
          <button
            type="button"
            className={`${STYLES.iconButton} lg:hidden`}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={SIZES.icon} />
          </button>

          {/* Desktop search */}
          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search
              size={SIZES.smallIcon}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              id="admin-search"
              type="search"
              placeholder="Search pages..."
              value={headerQuery}
              onChange={(e) => setHeaderQuery(e.target.value)}
              className="a-inp w-full py-2 pl-9 text-sm"
            />

            {headerQuery.trim() && (
              <div className={STYLES.searchDropdown}>
                {headerResults.length === 0 ? (
                  <p className="a-muted px-3 py-2 text-sm">No pages found.</p>
                ) : (
                  headerResults.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setHeaderQuery("")}
                      className={STYLES.menuItem}
                    >
                      <item.icon size={SIZES.smallIcon} />
                      {item.label}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" target="_blank" className={STYLES.viewLink}>
              View Website
              <ExternalLink size={SIZES.smallIcon} />
            </Link>

            <button
              type="button"
              className={STYLES.iconButton}
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun size={SIZES.icon} /> : <Moon size={SIZES.icon} />}
            </button>

            <ProfileMenu admin={admin} onLogout={handleLogout} />
          </div>
        </header>

        {/* Page content: the only part that scrolls */}
        <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5">{children}</main>
      </div>
    </div>
  );
}
