import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { RootDocumentShell } from "@/components/layout/root-document-shell";
import {
  requireAdminPermission,
  requireAdminUser,
} from "@/lib/auth/session";
import { getAdminRouteAccess } from "@/lib/admin/access";
import { rootMetadata } from "@/lib/root-metadata";

export const metadata = rootMetadata;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminUser({ fallbackPath: "/admin" });
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const requestedPath =
    requestHeaders.get("x-jnuits-return-to") || "/admin";
  const routeAccess = getAdminRouteAccess(requestedPath);
  const requiredPermission = routeAccess.requiredPermission;

  if (requiredPermission) {
    await requireAdminPermission(requiredPermission, {
      fallbackPath: "/admin/dashboard",
      requireAal2: routeAccess.requireAal2,
    });
  } else {
    await requireAdminUser({ fallbackPath: "/admin" });
  }

  return (
    <RootDocumentShell nonce={nonce}>
      <AdminShell>{children}</AdminShell>
    </RootDocumentShell>
  );
}
