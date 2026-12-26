import { describe, expect, it } from "vitest";
import { COOKIE_CATALOG, COOKIE_CATEGORY_LABELS } from "@/account/domain/cookie-consent";
import { currentVersion, LEGAL_DOCUMENTS } from "./catalog";
import { parseLegalMarkdown } from "./markdown";
import { readLegalDocument } from "./read-document";

// Intent 261211 (FR6.1, FR6.3): the privacy policy 2026-12-v3 explains every cookie the notice
// summarises, so the notice and the policy never disagree, and the notice's link lands on it.
async function cookieSection(): Promise<string> {
  const policy = await readLegalDocument("privacy-policy", "2026-12-v3");
  const start = policy.indexOf("\n## Cookies\n");
  expect(start).toBeGreaterThan(-1);
  const end = policy.indexOf("\n## ", start + 1);
  return policy.slice(start, end === -1 ? undefined : end);
}

describe("the Cookies section of the privacy policy 2026-12-v3", () => {
  it("names every cookie of the catalog with its category and duration", async () => {
    const section = await cookieSection();
    for (const entry of COOKIE_CATALOG) {
      expect(section).toContain(`**${entry.name}:**`);
      expect(section).toContain(entry.duration);
    }
    expect(section).toContain(COOKIE_CATEGORY_LABELS.necessary);
  });

  it("says there are no measurement or advertising cookies today", async () => {
    const section = await cookieSection();
    expect(section).toContain("não usamos cookies de medição de visitas nem de anúncios");
  });

  it("is reachable as #cookies and comes before the retention section", async () => {
    const blocks = parseLegalMarkdown(await readLegalDocument("privacy-policy", "2026-12-v3"));
    const ids = blocks.flatMap((block) => (block.type === "h2" && block.id ? [block.id] : []));
    expect(ids).toContain("cookies");
    expect(ids.indexOf("cookies")).toBeLessThan(ids.indexOf("por-quanto-tempo-guardamos"));
  });

  it("is in the policy in force from its effective date, and the v2 has no such section", async () => {
    const v3 = LEGAL_DOCUMENTS.find((entry) => entry.version === "2026-12-v3");
    expect(v3?.kind).toBe("privacy-policy");
    expect(currentVersion("privacy-policy", new Date("2026-12-11T12:00:00Z")).version).toBe(
      "2026-12-v3",
    );
    const v2 = await readLegalDocument("privacy-policy", "2026-12-v2");
    expect(v2).not.toContain("## Cookies");
  });
});
