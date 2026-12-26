// Intent 261211 (FR4.4): /sitemap.xml with the five public pages on APP_ORIGIN.
import type { MetadataRoute } from "next";
import { sitemapFor } from "./_landing/public-routes";
import { siteOrigin } from "./_landing/root-destination";

// Read per request: APP_ORIGIN is a runtime setting of each environment.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor(siteOrigin(process.env.APP_ORIGIN));
}
