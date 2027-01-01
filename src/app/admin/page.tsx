import { requireAdminPageUser as requireAdminUser } from "@/lib/admin/activity/page-access";
import { cookies } from "next/headers";
import Link from "next/link";
import {
  BarChart2,
  BookOpen,
  ClipboardList,
  FileCode2,
  FileText,
  FolderOpen,
  Mail,
  RefreshCcw,
  ScrollText,
  ShieldCheck,
  Users,
  UserCheck,
} from "lucide-react";
import {
  ADMIN_FLASH_COOKIE_NAME,
  parseAdminFlash,
} from "@/lib/admin/flash";
import {
  getAdminDashboardQuickLinks,
  resolveAdminDashboardCapabilities,
} from "@/lib/admin/dashboard-access";
import { createAdminClient } from "@/lib/supabase/admin";

const adminQuickIconMap = {
  barChart: BarChart2,
  book: BookOpen,
  clipboard: ClipboardList,
  code: FileCode2,
  file: FileText,
  folder: FolderOpen,
  mail: Mail,
  refresh: RefreshCcw,
  scroll: ScrollText,
  shield: ShieldCheck,
  userCheck: UserCheck,
  users: Users,
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function AdminPage() {
  await requireAdminUser({ fallbackPath: "/admin" });

  const admin = createAdminClient();
  const dashboardCapabilities = await resolveAdminDashboardCapabilities();
  const canManageMembership = dashboardCapabilities.membershipManage;
  const quickLinks = getAdminDashboardQuickLinks(dashboardCapabilities);
  const cookieStore = await cookies();
  const flash = parseAdminFlash(
    cookieStore.get(ADMIN_FLASH_COOKIE_NAME)?.value
  );

  const [
    pendingCountResult,
    activeInvitationsResult,
    membersCountResult,
    pendingWorkplaceCountResult,
    pendingProfileChangeCountResult,
  ] = await Promise.all([
    canManageMembership
      ? admin
          .from("membership_applications")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    canManageMembership
      ? admin
          .from("member_invitations")
          .select("*", { count: "exact", head: true })
          .eq("is_active", true)
          .is("revoked_at", null)
      : Promise.resolve({ count: 0 }),
    canManageMembership
      ? admin.from("members").select("*", { count: "exact", head: true })
      : Promise.resolve({ count: 0 }),
    canManageMembership
      ? admin
          .from("profile_update_requests")
          .select("*", { count: "exact", head: true })
          .eq("request_type", "workplace_update")
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    canManageMembership
      ? admin
          .from("profile_update_requests")
          .select("*", { count: "exact", head: true })
          .eq("request_type", "profile_change")
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
  ]);

  // Total pending count
  const totalPending =
    (pendingCountResult.count || 0) +
    (pendingWorkplaceCountResult.count || 0) +
    (pendingProfileChangeCountResult.count || 0);

  return (
    <div className="grid gap-8">

      {/* ── Page header ─────────────────────────────────────────────────────── */}
      <div className="admin-page-header">
        <div>
          <p className="admin-page-header__breadcrumb">Admin</p>
          <h1 className="admin-page-header__title">Dashboard</h1>
          <p className="admin-page-header__desc">
            Review pending work and open your authorized workspaces.
          </p>
        </div>
        {totalPending > 0 && (
          <div
            className="flex items-center gap-2 rounded-xl border px-4 py-2.5"
            style={{
              borderColor: "color-mix(in oklab, var(--brand-gold) 45%, transparent)",
              background: "color-mix(in oklab, var(--brand-gold) 8%, transparent)",
            }}
          >
            <span
              className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-black text-white"
              style={{ background: "var(--brand-gold)" }}
            >
              {totalPending}
            </span>
            <span className="text-sm font-semibold" style={{ color: "var(--brand-gold)" }}>
              items need your attention
            </span>
          </div>
        )}
      </div>

      {/* ── Flash ───────────────────────────────────────────────────────────── */}
      {flash ? (
        <section className="flash-panel" data-tone={flash.tone}>
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
            Operator feedback
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-heading)] text-2xl font-semibold tracking-[-0.03em]">
            {flash.title}
          </h2>
          <p className="section-copy mt-2">{flash.message}</p>
          {flash.invitationCode ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="route-tile">
                <h3>Generated claim code</h3>
                <p className="mt-2 font-[family-name:var(--font-mono)] text-xl tracking-[0.12em] text-[var(--brand-blue)]">
                  {flash.invitationCode}
                </p>
              </div>
              <div className="route-tile">
                <h3>Assigned JnUITS ID</h3>
                <p className="mt-2 font-[family-name:var(--font-mono)] text-lg tracking-[0.08em]">
                  {flash.jnuitsId || "Not available"}
                </p>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ── Metric cards ────────────────────────────────────────────────────── */}
      {canManageMembership ? (
        <section className="admin-metric-grid">
          <div
            className="admin-metric-card"
            data-tone={pendingCountResult.count ? "warning" : undefined}
          >
            <div className="admin-metric-card__icon">
              <UserCheck size={16} />
            </div>
            <p className="admin-metric-card__label">Pending applications</p>
            <p className="admin-metric-card__value">{pendingCountResult.count || 0}</p>
            <p className="admin-metric-card__sub">Awaiting operator review</p>
          </div>

          <div className="admin-metric-card" data-tone="info">
            <div className="admin-metric-card__icon">
              <Mail size={16} />
            </div>
            <p className="admin-metric-card__label">Active invitations</p>
            <p className="admin-metric-card__value">{activeInvitationsResult.count || 0}</p>
            <p className="admin-metric-card__sub">Claim codes outstanding</p>
          </div>

          <div
            className="admin-metric-card"
            data-tone={pendingWorkplaceCountResult.count ? "warning" : undefined}
          >
            <div className="admin-metric-card__icon">
              <ClipboardList size={16} />
            </div>
            <p className="admin-metric-card__label">Workplace requests</p>
            <p className="admin-metric-card__value">{pendingWorkplaceCountResult.count || 0}</p>
            <p className="admin-metric-card__sub">Pending workplace changes</p>
          </div>

          <div
            className="admin-metric-card"
            data-tone={pendingProfileChangeCountResult.count ? "warning" : undefined}
          >
            <div className="admin-metric-card__icon">
              <Users size={16} />
            </div>
            <p className="admin-metric-card__label">Profile changes</p>
            <p className="admin-metric-card__value">{pendingProfileChangeCountResult.count || 0}</p>
            <p className="admin-metric-card__sub">Pending profile edits</p>
          </div>

          <div className="admin-metric-card" data-tone="success">
            <div className="admin-metric-card__icon">
              <ShieldCheck size={16} />
            </div>
            <p className="admin-metric-card__label">Total members</p>
            <p className="admin-metric-card__value">{membersCountResult.count || 0}</p>
            <p className="admin-metric-card__sub">Registered portal accounts</p>
          </div>
        </section>
      ) : null}

      {/* ── Quick-action tiles ───────────────────────────────────────────────── */}
      {quickLinks.length > 0 ? (
        <section>
          <h2
            className="mb-3 text-xs font-bold uppercase tracking-[0.18em]"
            style={{ color: "var(--muted-foreground)" }}
          >
            Quick navigation
          </h2>
          <div className="admin-quick-grid">
            {quickLinks.map((link) => {
              const Icon =
                adminQuickIconMap[
                  link.iconKey as keyof typeof adminQuickIconMap
                ] || FolderOpen;

              return (
                <Link href={link.href} className="admin-quick-tile" key={link.href}>
                  <span className="admin-quick-tile__icon">
                    <Icon size={16} />
                  </span>
                  {link.label}
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
      {/* ── Source-of-truth membership workflows ───────────────────────────── */}
      {canManageMembership ? (
        <section id="membership-workflows" className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="eyebrow">Membership workflows</span>
              <h2 className="mt-4 font-[family-name:var(--font-heading)] text-[clamp(2rem,3vw,3rem)] leading-[0.96] tracking-[-0.04em]">
                Daily queues live on dedicated operator pages
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-7 text-[var(--muted-foreground)]">
              The dashboard summarizes queue pressure only. Open the dedicated
              workspace for approval, rejection, delivery, and audit actions.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <article className="route-tile">
              <h3>Applications</h3>
              <p>
                {pendingCountResult.count || 0} membership application{(pendingCountResult.count || 0) === 1 ? "" : "s"} waiting for review.
              </p>
              <Link className="queue-link" href="/admin/applications">
                Open applications
              </Link>
            </article>
            <article className="route-tile">
              <h3>Invitations</h3>
              <p>
                {activeInvitationsResult.count || 0} active claim-code invitation{(activeInvitationsResult.count || 0) === 1 ? "" : "s"}; delivery and revocation live in the invitation workspace.
              </p>
              <Link className="queue-link" href="/admin/invitations">
                Open invitations
              </Link>
            </article>
            <article className="route-tile">
              <h3>Profile requests</h3>
              <p>
                {(pendingWorkplaceCountResult.count || 0) + (pendingProfileChangeCountResult.count || 0)} profile or workplace request{((pendingWorkplaceCountResult.count || 0) + (pendingProfileChangeCountResult.count || 0)) === 1 ? "" : "s"} waiting for moderation.
              </p>
              <Link className="queue-link" href="/admin/profile-changes">
                Open profile requests
              </Link>
            </article>
          </div>

          <article className="route-tile" id="workplace">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3>Workplace directory and history</h3>
                <p className="mt-2">
                  The dedicated workplace workspace remains available for alumni
                  workplace history, stale profile checks, bulk moderation, and
                  direct profile corrections.
                </p>
              </div>
              <Link className="secondary-button" href="/admin/workplace">
                Open workplace workspace
              </Link>
            </div>
          </article>
        </section>
      ) : null}
    </div>
  );
}
