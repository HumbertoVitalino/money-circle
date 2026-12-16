import type { NextConfig } from "next";
import { securityHeaders } from "./src/platform/http/security-headers";

// The headers are built at build time from the environment's SUPABASE_URL (the Google sign-in
// redirects through it): see src/platform/http/security-headers.ts.
const headers = securityHeaders({
  isDevelopment: process.env.NODE_ENV === "development",
  supabaseUrl: process.env.SUPABASE_URL,
});

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // U7: the versioned legal texts are read from disk on the server (src/account/legal).
  outputFileTracingIncludes: { "/**": ["./src/account/legal/**/*.md"] },
  async headers() {
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;
