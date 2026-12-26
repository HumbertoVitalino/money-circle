// Security headers on every response (security-design §5, NFR7.3): only the application's own
// origin, no third-party domain, with one exception: "Entrar com Google" is a form posted to
// /auth/google that redirects to the environment's Supabase Auth and from there to Google.
// Browsers check form-action on every redirect of a form submission, so both are allowed there
// (and only there). Next.js hydration uses inline scripts, hence 'unsafe-inline'; 'unsafe-eval'
// only in development (React refresh).

export const GOOGLE_ACCOUNTS_ORIGIN = "https://accounts.google.com";

/** The origin (scheme, host and port) of SUPABASE_URL, or null when it is missing or invalid. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy({
  isDevelopment,
  supabaseUrl,
}: {
  isDevelopment: boolean;
  supabaseUrl: string | undefined;
}): string {
  const supabaseOrigin = originOf(supabaseUrl);
  const formTargets = [
    "'self'",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    GOOGLE_ACCOUNTS_ORIGIN,
  ];
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action ${formTargets.join(" ")}`,
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(options: {
  isDevelopment: boolean;
  supabaseUrl: string | undefined;
}): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
