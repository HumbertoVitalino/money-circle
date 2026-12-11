import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, originOf, securityHeaders } from "./security-headers";

function directive(policy: string, name: string): string | undefined {
  return policy
    .split("; ")
    .find((part) => part.startsWith(`${name} `))
    ?.slice(name.length + 1);
}

describe("security headers", () => {
  it("lets the Google sign-in form redirect to the environment's Supabase and to Google", () => {
    const policy = contentSecurityPolicy({
      isDevelopment: false,
      supabaseUrl: "https://abcdefgh.supabase.co/",
    });
    expect(directive(policy, "form-action")).toBe(
      "'self' https://abcdefgh.supabase.co https://accounts.google.com",
    );
  });

  it("keeps every other directive on the application's own origin", () => {
    const policy = contentSecurityPolicy({
      isDevelopment: false,
      supabaseUrl: "https://abcdefgh.supabase.co",
    });
    expect(directive(policy, "default-src")).toBe("'self'");
    expect(directive(policy, "connect-src")).toBe("'self'");
    expect(directive(policy, "script-src")).toBe("'self' 'unsafe-inline'");
    expect(directive(policy, "frame-ancestors")).toBe("'none'");
    expect(policy.match(/supabase\.co/g)).toHaveLength(1);
  });

  it("adds 'unsafe-eval' only in development", () => {
    const policy = contentSecurityPolicy({ isDevelopment: true, supabaseUrl: undefined });
    expect(directive(policy, "script-src")).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
  });

  it("leaves Supabase out when SUPABASE_URL is missing, invalid or not http(s)", () => {
    for (const supabaseUrl of [undefined, "", "not a url", "javascript:alert(1)"]) {
      const policy = contentSecurityPolicy({ isDevelopment: false, supabaseUrl });
      expect(directive(policy, "form-action")).toBe("'self' https://accounts.google.com");
    }
    expect(originOf("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321");
  });

  it("sends the same fixed headers as before besides the policy", () => {
    const keys = securityHeaders({ isDevelopment: false, supabaseUrl: undefined }).map(
      (h) => h.key,
    );
    expect(keys).toEqual([
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "X-Frame-Options",
      "Permissions-Policy",
    ]);
  });
});
