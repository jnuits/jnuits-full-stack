"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { useState, useEffect } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  BarChart2,
  BellRing,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileCode2,
  FileText,
  FolderOpen,
  ImageIcon,
  LayoutDashboard,
  Mail,
  Menu,
  Phone,
  RefreshCcw,
  ScrollText,
  Search,
  ShieldCheck,
  UserCog,
  Users,
  UserCheck,
  X,
} from "lucide-react";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AdminCommandPalette } from "./admin-command-palette";
import { AdminNetworkStatus } from "./admin-network-status";
import type {
  AdminBadgeCounts,
  AdminShellNavigationItem,
} from "./admin-shell";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  badge?: number | null;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const collapsibleGroups = new Set([
  "Membership",
  "Content",
  "Organization",
  "Settings",
]);

const iconByKey: Record<AdminShellNavigationItem["iconKey"], NavItem["icon"]> = {
  barChart: BarChart2,
  bell: BellRing,
  book: BookOpen,
  clipboard: ClipboardList,
  code: FileCode2,
  dashboard: LayoutDashboard,
  file: FileText,
  folder: FolderOpen,
  image: ImageIcon,
  mail: Mail,
  phone: Phone,
  refresh: RefreshCcw,
  scroll: ScrollText,
  shield: ShieldCheck,
  userCheck: UserCheck,
  userCog: UserCog,
  users: Users,
};

function buildNavGroups(
  counts: AdminBadgeCounts,
  navigationItems: AdminShellNavigationItem[]
): NavGroup[] {
  const groups: NavGroup[] = [];

  for (const item of navigationItems) {
    let group = groups.find((candidate) => candidate.label === item.group);

    if (!group) {
      group = { label: item.group, items: [] };
      groups.push(group);
    }

    group.items.push({
      badge: item.badgeKey ? counts[item.badgeKey] : undefined,
      href: item.href,
      icon: iconByKey[item.iconKey],
      label: item.label,
    });
  }

  return groups;
}

export type ExtendedAdminBadgeCounts = AdminBadgeCounts & {
  unreadNotices?: number | null;
};

interface Props {
  badgeCounts: AdminBadgeCounts | ExtendedAdminBadgeCounts;
  children?: React.ReactNode;
  navigationItems: AdminShellNavigationItem[];
  queueCountsUnavailable?: boolean;
  unreadNoticesCount?: number | null;
}

export function AdminNavClient({
  badgeCounts,
  children,
  navigationItems,
  queueCountsUnavailable = false,
  unreadNoticesCount = null,
}: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set()
  );
  const effectiveUnreadCount =
    unreadNoticesCount ??
    (badgeCounts as ExtendedAdminBadgeCounts).unreadNotices ??
    null;
  const groups = buildNavGroups(badgeCounts, navigationItems);

  function isActive(href: string): boolean {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  }

  const activeGroupLabel = groups.find((group) =>
    group.items.some((item) => isActive(item.href))
  )?.label;

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        document.getElementById("admin-sidebar-toggle")?.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const [prevActiveGroupLabel, setPrevActiveGroupLabel] = useState(activeGroupLabel);
  if (activeGroupLabel !== prevActiveGroupLabel) {
    setPrevActiveGroupLabel(activeGroupLabel);
    if (
      activeGroupLabel &&
      collapsibleGroups.has(activeGroupLabel) &&
      !expandedGroups.has(activeGroupLabel)
    ) {
      const next = new Set(expandedGroups);
      next.add(activeGroupLabel);
      setExpandedGroups(next);
    }
  }

  function toggleGroup(label: string) {
    setExpandedGroups((current) => {
      const next = new Set(current);

      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }

      return next;
    });
  }

  function renderItems(group: NavGroup, expanded = true) {
    return group.items.map((item) => {
      const Icon = item.icon;
      const active = isActive(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          className="admin-nav-link"
          data-active={active ? "true" : "false"}
          tabIndex={expanded ? undefined : -1}
        >
          <span className="admin-nav-link__icon" aria-hidden="true">
            <Icon size={15} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>{item.label}</span>
          {item.badge != null && item.badge > 0 ? (
            <span className="admin-nav-link__badge">
              {item.badge > 99 ? "99+" : item.badge}
            </span>
          ) : null}
        </Link>
      );
    });
  }

  return (
    <div className="admin-layout">
      <a href="#admin-main" className="admin-skip-link">
        Skip to main content
      </a>

      <div
        className="admin-sidebar-overlay"
        data-open={open ? "true" : "false"}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <aside
        className="admin-sidebar"
        data-open={open ? "true" : "false"}
        aria-label="Admin navigation"
      >
        <div className="admin-sidebar__brand">
          <SiteBrand compact href="/admin" />
          <div className="flex items-center gap-1.5">
            <span className="admin-sidebar__brand-badge">Admin</span>
            <button
              className="admin-sidebar-close"
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
              type="button"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <nav className="admin-sidebar__nav">
          {groups.map((group) => {
            const collapsible = collapsibleGroups.has(group.label);
            const expanded = !collapsible || expandedGroups.has(group.label);
            const groupBadgeCount = group.items.some(item => item.badge === null) ? 0 : group.items.reduce(
              (total, item) => total + (item.badge || 0),
              0
            );
            const groupId = `admin-nav-group-${group.label
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")}`;

            return (
              <div key={group.label} className="admin-nav-group">
                {collapsible ? (
                  <>
                    <button
                      aria-controls={groupId}
                      aria-expanded={expanded}
                      className="admin-nav-group__trigger"
                      data-active={group.label === activeGroupLabel ? "true" : "false"}
                      onClick={() => toggleGroup(group.label)}
                      type="button"
                    >
                      <span>{group.label}</span>
                      {groupBadgeCount > 0 ? (
                        <span className="admin-nav-group__badge">
                          {groupBadgeCount > 99 ? "99+" : groupBadgeCount}
                        </span>
                      ) : null}
                      <ChevronDown
                        aria-hidden="true"
                        className="admin-nav-group__chevron"
                        size={14}
                      />
                    </button>
                    <div
                      aria-hidden={!expanded}
                      className="admin-nav-group__items"
                      data-open={expanded ? "true" : "false"}
                      id={groupId}
                    >
                      {renderItems(group, expanded)}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="admin-nav-group__label">{group.label}</p>
                    {renderItems(group)}
                  </>
                )}
              </div>
            );
          })}
        </nav>

        <div className="admin-sidebar__footer">
          <ThemeToggle />
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-sidebar__view-site"
          >
            View site ↗
          </Link>
        </div>
      </aside>

      <div className="admin-page-wrap">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              id="admin-sidebar-toggle"
              className="admin-sidebar-toggle"
              aria-label={open ? "Close sidebar" : "Open sidebar"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              type="button"
            >
              {open ? <X size={16} /> : <Menu size={16} />}
            </button>
            <span className="admin-topbar__title">
              <span className="admin-topbar__title-desktop">
                JnUITS — Operator Workspace
              </span>
              <span className="admin-topbar__title-mobile">Operator Workspace</span>
            </span>
          </div>
          <div className="admin-topbar__right">
            <button
              type="button"
              className="admin-topbar__search-btn"
              onClick={() => setCommandOpen(true)}
              aria-label="Search admin workspace (Ctrl+K or ⌘K)"
              title="Search and jump to any section (Ctrl+K / ⌘K)"
            >
              <Search size={14} aria-hidden="true" />
              <span className="admin-topbar__search-text">Search...</span>
              <kbd className="admin-topbar__search-kbd">⌘K</kbd>
            </button>
            <AdminNetworkStatus />
            {effectiveUnreadCount != null && effectiveUnreadCount > 0 ? (
              <Link
                href="/admin/notifications"
                className="admin-topbar__unread-btn relative inline-flex items-center justify-center p-2 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[color-mix(in_oklab,var(--background)_70%,var(--card))] transition-colors"
                aria-label={`${effectiveUnreadCount} unread security notifications`}
                title={`${effectiveUnreadCount} unread security notifications`}
              >
                <BellRing size={15} className="text-[var(--primary,#0284c7)]" aria-hidden="true" />
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--primary,#0284c7)] px-1 font-mono text-[10px] font-bold text-white">
                  {effectiveUnreadCount > 99 ? "99+" : effectiveUnreadCount}
                </span>
              </Link>
            ) : null}
            <LogoutButton
              className="secondary-button admin-topbar__logout inline-flex items-center gap-2 text-sm"
              redirectTo="/admin/login"
            />
            <ThemeToggle />
          </div>
        </header>

        <main id="admin-main" tabIndex={-1} className="admin-content">
          {queueCountsUnavailable ? <p className="flash-panel" data-tone="warning" role="status" aria-label="Queue counts">Queue counts are temporarily unavailable. Open a queue to retry; dashboard controls remain available.</p> : null}
          {children}
        </main>
      </div>

      <AdminCommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        navigationItems={navigationItems}
      />
    </div>
  );
}