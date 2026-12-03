import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  buildPublicContentSecurityPolicy,
  buildSecurityHeaders,
} from "./http-headers";

describe("security headers", () => {
  it("omits unsafe-eval from production nonced CSP", () => {
    const csp = buildContentSecurityPolicy({ allowUnsafeEval: false, nonce: "fixture-nonce" });

    expect(csp).toContain("'nonce-fixture-nonce' 'strict-dynamic'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(csp).toContain("https://api.pwnedpasswords.com");
    expect(csp).toContain("https://*.sentry.io");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain(
      "frame-src 'self' https://challenges.cloudflare.com https://www.google.com"
    );
  });

  it("builds a cacheable public CSP without nonces or unsafe-eval", () => {
    const csp = buildPublicContentSecurityPolicy({ allowUnsafeEval: false });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com");
    expect(csp).toContain("https://*.sentry.io");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("'nonce-");
    expect(csp).not.toContain("'strict-dynamic'");
  });

  it("keeps the powered-by replacement headers explicit", () => {
    const headers = buildSecurityHeaders({ allowUnsafeEval: false, includeHsts: true });
    const headerMap = new Map(headers.map((header) => [header.key, header.value]));

    expect(headerMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headerMap.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(headerMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(headerMap.has("X-Powered-By")).toBe(false);
    expect(headerMap.has("Content-Security-Policy")).toBe(false);
  });
});
