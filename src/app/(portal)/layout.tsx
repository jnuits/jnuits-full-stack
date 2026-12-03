import { headers } from "next/headers";
import { RootDocumentShell } from "@/components/layout/root-document-shell";
import { rootMetadata } from "@/lib/root-metadata";

export const metadata = rootMetadata;

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return <RootDocumentShell nonce={nonce}>{children}</RootDocumentShell>;
}
