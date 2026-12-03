import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/admin/",
        "/portal",
        "/portal/",
        "/profile",
        "/profile/",
        "/api/",
        "/auth/",
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/monitoring",
        "/*?*",
      ],
    },
    sitemap: "https://jnuits.org.bd/sitemap.xml",
  };
}
