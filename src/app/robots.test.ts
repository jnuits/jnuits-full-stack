import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots.txt policy", () => {
  it("allows public crawling while blocking auth, private, API, monitoring, and query-string URLs", () => {
    const policy = robots();
    const rules = Array.isArray(policy.rules) ? policy.rules[0] : policy.rules;

    expect(policy.sitemap).toBe("https://jnuits.org.bd/sitemap.xml");
    expect(rules?.userAgent).toBe("*");
    expect(rules?.allow).toBe("/");
    expect(rules?.disallow).toEqual(
      expect.arrayContaining([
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
      ])
    );
  });
});
