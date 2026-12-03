import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
const mocks = vi.hoisted(() => ({
  refresh: false,
  createServerClient: vi.fn(),
}));
vi.mock("@/lib/supabase/config",()=>({getSupabaseUrl:()=>"https://example.test",getSupabasePublishableKey:()=>"fixture-key"}));
vi.mock("@/lib/auth/mfa",()=>({checkAdminMFA:vi.fn()}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    url: string,
    key: string,
    options: { cookies: { setAll: (cookies: unknown[]) => void } }
  ) => {
    mocks.createServerClient(url, key);
    return {
      auth: {
        getUser: async () => {
          if (mocks.refresh) {
            options.cookies.setAll([
              { name: "sb-fixture", value: "refreshed", options: { httpOnly: true, sameSite: "lax" } },
            ]);
          }
          return { data: { user: null } };
        },
        getClaims: async () => ({ data: null }),
      },
    };
  },
}));
import { config, proxy } from "./proxy";
function request(path="/portal/login",extra:Record<string,string>={}) {return new NextRequest("https://example.test"+path,{headers:{accept:"text/html","x-nonce":"attacker-nonce","content-security-policy":"script-src * 'unsafe-inline'",...extra}});}
function forwarded(response:Response,key:string){return response.headers.get("x-middleware-request-"+key);}
beforeEach(()=>{mocks.refresh=false;mocks.createServerClient.mockClear();vi.stubEnv("NODE_ENV","production");vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "");});
describe("proxy matcher scoping", () => {
  it.each([
    "/admin",
    "/admin/dashboard",
    "/admin/login",
    "/admin/invite/accept",
    "/portal",
    "/portal/dashboard",
    "/portal/login",
    "/profile",
    "/profile/edit",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ])("matches auth/portal/admin route %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  });

  it.each([
    "/",
    "/about",
    "/committee",
    "/committee/7th",
    "/events",
    "/gallery",
    "/members",
    "/certificates",
    "/contact",
    "/logo.svg",
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
    "/api/members",
    "/monitoring",
    "/wp-login.php",
    "/.env",
  ])("skips public, static, API, and scanner route %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
  });

  it("skips router prefetches on auth entry pages", () => {
    expect(
      unstable_doesMiddlewareMatch({
        config,
        url: "/login",
        headers: { "next-router-prefetch": "1" },
      })
    ).toBe(false);
    expect(
      unstable_doesMiddlewareMatch({
        config,
        url: "/register",
        headers: { purpose: "prefetch" },
      })
    ).toBe(false);
  });
});
describe("document CSP",()=>{
  it("overwrites spoofed headers with a matching nonce and production CSP",async()=>{
    const response=await proxy(request());const nonce=forwarded(response,"x-nonce");const csp=response.headers.get("content-security-policy")!;
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{32}=?$/);expect(nonce).not.toBe("attacker-nonce");
    expect(forwarded(response,"content-security-policy")).toBe(csp);expect(csp).toContain("'nonce-"+nonce+"'");
    const scripts=csp.split(";").find(value=>value.trim().startsWith("script-src"))!;
    expect(scripts).toContain("'strict-dynamic'");expect(scripts).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(response.headers.get("cache-control")).toBe("private, no-store, no-transform");
  });
  it("skips Supabase client allocation for anonymous requests", async () => {
    const loginRes = await proxy(request("/portal/login"));
    expect(loginRes.status).toBe(200);
    expect(mocks.createServerClient).not.toHaveBeenCalled();

    const adminRes = await proxy(request("/admin/dashboard"));
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get("location")).toContain("/admin/login");
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });
  it("prevents intermediaries from transforming nonced document scripts", async () => {
    const response = await proxy(request("/admin/login"));
    expect(response.headers.get("cache-control")?.split(",").map(value => value.trim())).toContain("no-transform");
  });
  it("identifies the built Git revision without trusting request headers", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "a".repeat(40));
    const response = await proxy(request("/portal/login", { "x-jnuits-release": "b".repeat(40) }));
    expect(response.headers.get("x-jnuits-release")).toBe("a".repeat(40));
  });
  it("does not expose a custom non-SHA Sentry release value", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_RELEASE", "custom-private-release-label");
    expect((await proxy(request())).headers.get("x-jnuits-release")).toBeNull();
  });
  it("protects HTML detail slugs containing a dot",async()=>{
    const response=await proxy(request("/admin/content/release.v2"));expect(response.headers.get("content-security-policy")).toContain("strict-dynamic");
  });
  it("issues a new unpredictable nonce for each document",async()=>{
    expect(forwarded(await proxy(request()),"x-nonce")).not.toBe(forwarded(await proxy(request()),"x-nonce"));
  });
  it.each([["/api/newsletter/confirm",{}],["/portal/dashboard",{rsc:"1"}],["/portal/dashboard",{"next-router-prefetch":"1"}],["/portal/dashboard",{purpose:"prefetch"}],["/sitemap.xml",{}]])("strips injected nonce/CSP from non-document request %s %j",async(path,headers)=>{
    const response=await proxy(request(path,headers));expect(forwarded(response,"x-nonce")).toBeNull();expect(forwarded(response,"content-security-policy")).toBeNull();expect(response.headers.get("content-security-policy")).toBeNull();
  });
  it("preserves refreshed session cookies in the response AND rendering headers",async()=>{
    mocks.refresh=true;const response=await proxy(request("/portal/login",{cookie:"sb-fixture=old"}));
    expect(response.headers.get("set-cookie")).toContain("sb-fixture=refreshed");expect(forwarded(response,"cookie")).toContain("sb-fixture=refreshed");expect(forwarded(response,"x-nonce")).toBeTruthy();
  });
  it("retains refreshed cookies and policy on protected redirects",async()=>{
    mocks.refresh=true;const response=await proxy(request("/admin/dashboard",{cookie:"sb-fixture=old"}));
    expect(response.status).toBe(307);expect(response.headers.get("set-cookie")).toContain("sb-fixture=refreshed");expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
  });
});
