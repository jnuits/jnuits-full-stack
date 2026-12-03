import type { Metadata } from "next";
import Link from "next/link";
import { RootDocumentShell } from "@/components/layout/root-document-shell";

export const metadata: Metadata = {
  title: "Page Not Found | JnUITS",
  description: "The requested page could not be found.",
};

export default function GlobalNotFound() {
  return (
    <RootDocumentShell>
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="glass-card max-w-md w-full p-8 text-center">
          <p className="eyebrow">404</p>
          <h1 className="section-title mt-3">Page not found</h1>
          <p className="section-copy mt-3">
            The page you requested does not exist or may have moved.
          </p>
          <div className="mt-6 flex justify-center">
            <Link className="primary-button" href="/" prefetch={false}>
              Return home
            </Link>
          </div>
        </div>
      </main>
    </RootDocumentShell>
  );
}
