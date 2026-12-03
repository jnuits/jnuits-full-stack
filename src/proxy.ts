import { randomBytes } from "node:crypto";
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { buildContentSecurityPolicy } from "@/lib/security/http-headers";

function isDocumentRequest(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!["GET", "HEAD"].includes(request.method) || path === "/api" || path.startsWith("/api/") || path.startsWith("/_next/") || path.startsWith("/images/") || ["/sitemap.xml", "/robots.txt", "/favicon.ico"].includes(path)) return false;
  if (request.headers.get("rsc") === "1" || request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch") return false;
  const accept = request.headers.get("accept");
  return !accept || accept.includes("text/html") || accept === "*/*" || request.headers.get("sec-fetch-dest") === "document";
}

export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("x-nonce");
  headers.delete("content-security-policy");
  let csp: string | undefined;
  if (isDocumentRequest(request)) {
    const nonce = randomBytes(24).toString("base64");
    csp = buildContentSecurityPolicy({ nonce });
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
  }
  const response = await updateSession(request, headers);
  if (csp) {
    response.headers.set("Content-Security-Policy", csp);
    // Nonced HTML must not be cached or rewritten by an intermediary.
    // Rocket Loader rewrites framework scripts and breaks strict-CSP hydration.
    response.headers.set("Cache-Control", "private, no-store, no-transform");
    // Next config embeds this public release at build time, so the domain smoke
    // check can detect a stale deployment rather than trusting an event URL.
    const release = process.env.NEXT_PUBLIC_SENTRY_RELEASE;
    if (release && /^[a-f0-9]{40}$/i.test(release)) {
      response.headers.set("X-JnUITS-Release", release);
    }
  }
  return response;
}

// Scope Proxy strictly to auth, portal, and admin routes that require session
// refresh, RBAC/MFA gates, and per-request nonced strict-dynamic CSP.
// Public pages, static assets, APIs, and 404s bypass Proxy completely so Vercel
// Fluid middleware CPU stays near zero and public pages serve from CDN/ISR.
export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/portal",
    "/portal/:path*",
    "/profile",
    "/profile/:path*",
    {
      source: "/login",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/register",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/forgot-password",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/reset-password",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/verify-email",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
