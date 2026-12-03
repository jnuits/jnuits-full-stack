import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import {
  buildPublicContentSecurityPolicy,
  buildSecurityHeaders,
} from "./src/lib/security/http-headers";

const sentryRelease =
  process.env.SENTRY_RELEASE ?? process.env.VERCEL_GIT_COMMIT_SHA;
const verifiedReleaseSha =
  sentryRelease && /^[a-f0-9]{40}$/i.test(sentryRelease)
    ? sentryRelease
    : undefined;

const nextConfig: NextConfig = {
  experimental: {
    globalNotFound: true,
    serverActions: {
      // A CSV import is capped at 2 MB in the action. Leave room for multipart form overhead.
      bodySizeLimit: "3mb",
    },
  },
  env: sentryRelease
    ? {
        NEXT_PUBLIC_SENTRY_RELEASE: sentryRelease,
      }
    : {},
  async headers() {
    const baseHeaders = [
      ...buildSecurityHeaders(),
      ...(verifiedReleaseSha
        ? [{ key: "X-JnUITS-Release", value: verifiedReleaseSha }]
        : []),
    ];

    return [
      {
        headers: baseHeaders,
        source: "/:path*",
      },
      {
        // Public static/ISR routes receive a strong static CSP at the CDN edge.
        // Auth, portal, and admin routes are excluded here and receive strict
        // per-request nonced CSP from src/proxy.ts.
        source:
          "/((?!admin(?:/|$)|portal(?:/|$)|profile(?:/|$)|login$|register$|forgot-password$|reset-password$|verify-email$|auth(?:/|$)|api(?:/|$)|_next(?:/|$)|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|manifest\\.webmanifest$|logo\\.svg$|images/).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: buildPublicContentSecurityPolicy(),
          },
        ],
      },
    ];
  },

  async redirects() {
    return [
      {
        source: "/members/join",
        destination: "/membership-form",
        permanent: false,
      },
      {
        source: "/memberDirectory",
        destination: "https://memberlistjnuits.vercel.app/",
        permanent: false, // true দিলে ব্রাউজার এটা ক্যাশ করে রাখবে (308 redirect)। প্রয়োজন হলে false দিতে পারেন।
      },
    ];
  },
  
  images: {
    // Cloudinary already applies bounded transformations. Avoid Next's optional
    // Sharp optimizer until stable Next supports patched Sharp 0.35.x.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  poweredByHeader: false,
};

export default withSentryConfig(nextConfig, {
  authToken: process.env.SENTRY_AUTH_TOKEN,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  widenClientFileUpload: Boolean(process.env.SENTRY_AUTH_TOKEN),
  tunnelRoute: "/monitoring",
  silent: !process.env.CI,
});
