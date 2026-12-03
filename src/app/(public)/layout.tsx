import { RootDocumentShell } from "@/components/layout/root-document-shell";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { rootMetadata } from "@/lib/root-metadata";

export const metadata = rootMetadata;

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RootDocumentShell>
      <a href="#main-content" className="public-skip-link" tabIndex={0}>
        Skip to main content
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="public-site flex-1">
        {children}
      </main>
      <SiteFooter />
    </RootDocumentShell>
  );
}
