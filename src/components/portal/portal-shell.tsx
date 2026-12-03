"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { useState, useEffect, useRef } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  FolderKanban,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  MessageSquareHeart,
  User,
  UserPen,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { SiteBrand } from "@/components/layout/site-brand";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { formatMembershipIdForDisplay } from "@/lib/members/jnuits-id";
import { portalNavigation } from "@/lib/site";
import type { PortalAccessMode } from "@/lib/auth/session";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const portalNavByHref = new Map(
  portalNavigation.map((item) => [item.href, item])
);

function createNavItem(
  href: string,
  fallbackLabel: string,
  icon: NavItem["icon"]
): NavItem {
  const item = portalNavByHref.get(href);
  return {
    href,
    label: item?.label ?? fallbackLabel,
    icon,
  };
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "My Workspace",
    items: [
      createNavItem("/portal", "Overview", LayoutDashboard),
      createNavItem("/portal/profile", "My Profile", User),
      createNavItem("/portal/profile/edit", "Edit Profile", UserPen),
    ],
  },
  {
    label: "Member Services",
    items: [
      createNavItem("/portal/blogs", "Draft Blogs", BookOpen),
      createNavItem("/portal/tickets", "Tickets", LifeBuoy),
      createNavItem("/portal/mentorship", "Mentorship", MessageSquareHeart),
      createNavItem("/portal/projects", "My Projects", FolderKanban),
      createNavItem("/portal/activity", "Activity", BarChart3),
      createNavItem("/portal/profile/change-password", "Password", KeyRound),
    ],
  },
];

const ADVISOR_NAV_GROUPS: NavGroup[] = [
  {
    label: "Advisor Workspace",
    items: [
      createNavItem("/portal", "Overview", LayoutDashboard),
      createNavItem("/portal/advisor/profile", "Advisor Profile", GraduationCap),
      createNavItem("/portal/blogs", "Draft Blogs", BookOpen),
      createNavItem("/portal/profile/change-password", "Password", KeyRound),
    ],
  },
];

const RESTRICTED_NAV_GROUPS: NavGroup[] = [{
  label: "Membership and account",
  items: [
    createNavItem("/portal/membership", "Membership", GraduationCap),
    createNavItem("/portal/profile/change-password", "Password", KeyRound),
  ],
}];
const BLOCKED_NAV_GROUPS: NavGroup[] = [];

function isActive(pathname: string, href: string): boolean {
  if (href === "/portal") return pathname === "/portal";
  return pathname.startsWith(href);
}

interface PortalShellProps {
  accessMode?: PortalAccessMode;
  avatarUrl?: null | string;
  children: React.ReactNode;
  memberName?: string | null;
  jnuitsId?: string | null;
  portalRole?: null | string;
}

function getPortalRoleLabel(portalRole: null | string) {
  if (!portalRole) {
    return "Portal workspace";
  }

  return `${portalRole.replaceAll("_", " ")} workspace`;
}

function getDefaultExpandedGroups(groups: NavGroup[]) {
  return new Set(groups.map((group) => group.label));
}

export function PortalShell({
  accessMode = "mutable",
  avatarUrl = null,
  children,
  memberName,
  jnuitsId,
  portalRole = null,
}: PortalShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasSidebarOpenRef = useRef(false);
  const navGroups = accessMode === "blocked" ? BLOCKED_NAV_GROUPS : accessMode === "restricted" ? RESTRICTED_NAV_GROUPS : portalRole === "advisor" ? ADVISOR_NAV_GROUPS : NAV_GROUPS;
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() =>
    getDefaultExpandedGroups(navGroups)
  );

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (sidebarOpen) setSidebarOpen(false);
  }

  // Restore focus to toggle button when sidebar closes
  useEffect(() => {
    if (wasSidebarOpenRef.current && !sidebarOpen) {
      toggleButtonRef.current?.focus();
    }
    wasSidebarOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [sidebarOpen]);

  // Move focus into the mobile drawer and keep keyboard navigation inside it.
  useEffect(() => {
    if (!sidebarOpen) return;

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        return;
      }

      if (event.key !== "Tab" || !sidebarRef.current) {
        return;
      }

      const focusable = Array.from(
        sidebarRef.current.querySelectorAll<HTMLElement>(
          'a[href]:not([tabindex="-1"]), button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      const first = focusable[0];
      const last = focusable.at(-1);

      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!sidebarRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const [prevNavGroups, setPrevNavGroups] = useState(navGroups);
  if (navGroups !== prevNavGroups) {
    setPrevNavGroups(navGroups);
    const next = new Set(expandedGroups);
    let changed = false;
    for (const group of navGroups) {
      if (!next.has(group.label)) {
        next.add(group.label);
        changed = true;
      }
    }
    if (changed) {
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

  const displayJnuitsId = formatMembershipIdForDisplay(jnuitsId);

  return (
    <>
      <a href="#portal-main-content" className="portal-skip-link">
        Skip to main content
      </a>

      <div
        className="portal-sidebar-overlay"
        data-open={sidebarOpen ? "true" : "false"}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
        style={{ display: sidebarOpen ? "block" : "none" }}
      />

      <aside
        ref={sidebarRef}
        id="portal-sidebar-navigation"
        className="portal-sidebar"
        data-open={sidebarOpen ? "true" : "false"}
        aria-label={portalRole === "advisor" ? "Advisor portal navigation" : "Member portal navigation"}
      >
        <div className="portal-sidebar__header">
          <div className="portal-sidebar__brand">
            <SiteBrand compact href="/portal" />
            <div className="flex items-center gap-1.5">
              <ThemeToggle />
              <button
                ref={closeButtonRef}
                type="button"
                className="portal-sidebar-close"
                aria-label="Close navigation"
                onClick={() => setSidebarOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="portal-id-card">
            <ProfileAvatar
              className="portal-id-card__profile-avatar"
              name={memberName}
              src={avatarUrl}
              size="sm"
            />
            <div className="portal-id-card__info">
              <p className="portal-id-card__name">{memberName ?? (portalRole === "advisor" ? "Advisor" : "Member")}</p>
              {displayJnuitsId && (
                <p className="portal-id-card__id">{displayJnuitsId}</p>
              )}
            </div>
          </div>
        </div>

        <nav className="portal-sidebar__nav">
          {navGroups.map((group) => {
            const expanded = expandedGroups.has(group.label);
            const groupId = `portal-nav-group-${group.label
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")}`;

            return (
              <div key={group.label} className="portal-nav-group">
                <button
                  aria-controls={groupId}
                  aria-expanded={expanded}
                  className="portal-nav-group__trigger"
                  onClick={() => toggleGroup(group.label)}
                  type="button"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="portal-nav-group__chevron"
                    size={14}
                  />
                </button>
                <div
                  aria-hidden={!expanded}
                  className="portal-nav-group__items"
                  data-open={expanded ? "true" : "false"}
                  id={groupId}
                >
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="portal-nav-link"
                        data-active={active ? "true" : "false"}
                        tabIndex={expanded ? undefined : -1}
                      >
                        <span className="portal-nav-link__icon" aria-hidden="true">
                          <Icon size={13} />
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="portal-sidebar__footer">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="portal-sidebar__view-site"
          >
            View public site ↗
          </Link>
        </div>
      </aside>

      <div className="portal-content">
        <div className="portal-topbar">
          <div className="portal-topbar__left flex items-center gap-3 min-w-0">
            <button
              ref={toggleButtonRef}
              className="portal-sidebar-toggle"
              aria-controls="portal-sidebar-navigation"
              aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? <X size={15} /> : <Menu size={15} />}
            </button>
            <div className="hidden md:flex items-center gap-2 min-w-0 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              <span>JnUITS</span>
              <span className="text-[var(--line)]">/</span>
              <span className="text-[var(--foreground)] truncate">
                {portalRole === "advisor" ? "Advisor Portal" : "Member Portal"}
              </span>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 min-w-0">
            <span
              className="portal-badge portal-badge--member"
              title={getPortalRoleLabel(portalRole)}
            >
              {getPortalRoleLabel(portalRole)}
            </span>
            <LogoutButton
              className="secondary-button inline-flex items-center gap-2 text-sm shrink-0"
              redirectTo="/portal/login"
            />
          </div>
        </div>

        <main className="portal-main" id="portal-main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
