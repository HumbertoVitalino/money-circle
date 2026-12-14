// Intent 261211 (FR4.4): what search engines may index. Only the public pages are listed in the
// sitemap and allowed in production; the app's screens are disallowed, and every environment other
// than production (homologação, local) asks that nothing be indexed. Pure functions: the
// environment and the origin come as arguments (VERCEL_ENV is set by Vercel itself; APP_ORIGIN
// already exists), so no new variable is needed.
import type { MetadataRoute } from "next";

/** The public pages, in the order the sitemap lists them. */
export const PUBLIC_PAGES = [
  "/",
  "/entrar",
  "/criar-conta",
  "/termos-de-uso",
  "/politica-de-privacidade",
] as const;

/** The app's screens and endpoints, never indexed (the proxy guards them anyway). */
export const APP_PREFIXES = [
  "/painel",
  "/pendencias",
  "/boas-vindas",
  "/inicio",
  "/perfil",
  "/membros",
  "/lancamentos",
  "/resumo",
  "/divisao",
  "/vr-va",
  "/cartoes",
  "/investimentos",
  // Intent 261213 (FR3.2): the administrator's panel, never indexed.
  "/admin",
  "/antes-de-comecar",
  "/nova-senha",
  "/recuperar-senha",
  "/convite",
  "/auth",
  "/api",
] as const;

function absolute(origin: URL, path: string): string {
  return new URL(path, origin).toString();
}

export function robotsFor(env: string | undefined, origin: URL | undefined): MetadataRoute.Robots {
  if (env !== "production") {
    // Homologação and local: nothing is indexed, and no sitemap is announced.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: [...PUBLIC_PAGES],
      // A prefix rule also covers what is below it ("/painel" covers "/painel/gastos").
      disallow: [...APP_PREFIXES],
    },
    ...(origin ? { sitemap: absolute(origin, "/sitemap.xml"), host: origin.origin } : {}),
  };
}

export function sitemapFor(origin: URL | undefined): MetadataRoute.Sitemap {
  if (!origin) return [];
  return PUBLIC_PAGES.map((path) => ({
    url: absolute(origin, path),
    changeFrequency: "monthly" as const,
    priority: path === "/" ? 1 : 0.5,
  }));
}
