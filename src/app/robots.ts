// Intent 261211 (FR4.4): /robots.txt. Production lets search engines index the public pages only;
// homologação and local ask that nothing be indexed (src/app/_landing/public-routes.ts).
import type { MetadataRoute } from "next";
import { robotsFor } from "./_landing/public-routes";
import { siteOrigin } from "./_landing/root-destination";

// Read per request: VERCEL_ENV and APP_ORIGIN are runtime settings of each environment.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return robotsFor(process.env.VERCEL_ENV, siteOrigin(process.env.APP_ORIGIN));
}
