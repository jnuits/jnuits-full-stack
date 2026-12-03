import Link from "next/link";

export default function PublicNotFound() {
  return (
    <div className="shell py-16">
      <section className="glass-card mx-auto max-w-lg px-6 py-10 text-center sm:px-8">
        <p className="eyebrow">404</p>
        <h1 className="section-title mt-3">Page not found</h1>
        <p className="section-copy mt-3">
          The page or record you requested is not available.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link className="primary-button" href="/" prefetch={false}>
            Return home
          </Link>
          <Link className="secondary-button" href="/contact" prefetch={false}>
            Contact JnUITS
          </Link>
        </div>
      </section>
    </div>
  );
}
