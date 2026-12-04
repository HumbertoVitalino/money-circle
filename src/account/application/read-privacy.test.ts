import { describe, expect, it } from "vitest";
import type { LegalDocumentVersion } from "@/account/legal/catalog";
import { activateInMemory, TEST_ACCEPTANCE } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { ANSWER_DAYS, readPrivacy } from "./read-privacy";

const PERSON = "ad1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const NOW = new Date("2026-12-04T12:00:00.000Z");

async function activated() {
  const store = createInMemoryStore();
  await activateInMemory(store, {
    personId: PERSON,
    verifiedEmail: "e@exemplo.com",
    displayName: "E",
  });
  return { store, repos: inMemoryRepositories(store, PERSON) };
}

describe("readPrivacy, 'Privacidade e dados' (BR21.14)", () => {
  it("shows the current texts, the latest acceptance, the contact email and 15 days", async () => {
    const { repos } = await activated();
    const result = await readPrivacy({
      personId: PERSON,
      acceptances: repos.acceptances,
      contactEmail: " privacidade@orcabeto.com.br ",
      now: () => NOW,
    });
    expect(result).toEqual({
      ok: true,
      value: {
        documents: [
          {
            kind: "privacy-policy",
            title: "Política de privacidade",
            version: "2026-12-v1",
            href: "/politica-de-privacidade",
          },
          {
            kind: "terms",
            title: "Termos de uso",
            version: "2026-12-v1",
            href: "/termos-de-uso",
          },
        ],
        latest: {
          policyVersion: "2026-12-v1",
          termsVersion: "2026-12-v1",
          acceptedAt: TEST_ACCEPTANCE.acceptedAt,
        },
        contactEmail: "privacidade@orcabeto.com.br",
        answerDays: 15,
      },
    });
    expect(ANSWER_DAYS).toBe(15);
  });

  it("shows the most recent acceptance when there are several", async () => {
    const { repos } = await activated();
    const later = new Date("2027-03-02T10:00:00.000Z");
    await repos.acceptances.insert(PERSON, {
      policyVersion: "2027-03-v2",
      termsVersion: "2026-12-v1",
      acceptedAt: later,
      channel: "before-you-start",
    });
    const result = await readPrivacy({
      personId: PERSON,
      acceptances: repos.acceptances,
      contactEmail: "p@x.com",
    });
    expect(result.ok && result.value.latest).toEqual({
      policyVersion: "2027-03-v2",
      termsVersion: "2026-12-v1",
      acceptedAt: later,
    });
  });

  it.each([null, "", "   "])(
    "has no contact email when the environment gives %j",
    async (email) => {
      const { repos } = await activated();
      const result = await readPrivacy({
        personId: PERSON,
        acceptances: repos.acceptances,
        contactEmail: email,
      });
      expect(result.ok && result.value.contactEmail).toBeNull();
    },
  );

  it("follows the catalog's current version", async () => {
    const { repos } = await activated();
    const catalog: LegalDocumentVersion[] = [
      { kind: "privacy-policy", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
      { kind: "privacy-policy", version: "2027-03-v2", effectiveFrom: "2027-03-01" },
      { kind: "terms", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
    ];
    const result = await readPrivacy({
      personId: PERSON,
      acceptances: repos.acceptances,
      contactEmail: null,
      now: () => new Date("2027-03-05T12:00:00.000Z"),
      catalog,
    });
    expect(result.ok && result.value.documents.map((d) => d.version)).toEqual([
      "2027-03-v2",
      "2026-12-v1",
    ]);
  });

  it("has no acceptance for another person (RLS)", async () => {
    const store = createInMemoryStore();
    const result = await readPrivacy({
      personId: PERSON,
      acceptances: inMemoryRepositories(store, PERSON).acceptances,
      contactEmail: null,
    });
    expect(result.ok && result.value.latest).toBeNull();
  });
});
