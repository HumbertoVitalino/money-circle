import { describe, expect, it } from "vitest";
import {
  currentVersion,
  currentVersions,
  isPublishedVersion,
  LEGAL_DOCUMENTS,
  type LegalDocumentVersion,
} from "./catalog";
import { readLegalDocument } from "./read-document";

const CATALOG: LegalDocumentVersion[] = [
  { kind: "privacy-policy", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
  { kind: "privacy-policy", version: "2027-03-v2", effectiveFrom: "2027-03-01" },
  { kind: "terms", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
];

describe("legal catalog (BR21.4, BR21.23)", () => {
  it("has a version in force of each kind today", () => {
    expect(currentVersions(new Date("2026-12-04T12:00:00Z"))).toEqual({
      policyVersion: "2026-12-v1",
      termsVersion: "2026-12-v1",
    });
  });

  it("keeps the previous version until the effective date of a future one", () => {
    const before = new Date("2027-02-28T12:00:00Z");
    expect(currentVersion("privacy-policy", before, CATALOG).version).toBe("2026-12-v1");
    const after = new Date("2027-03-01T12:00:00Z");
    expect(currentVersion("privacy-policy", after, CATALOG).version).toBe("2027-03-v2");
    expect(currentVersion("terms", after, CATALOG).version).toBe("2026-12-v1");
  });

  it("uses the civil date of Brasília: 23h30 of the eve is still the old version", () => {
    // 2027-03-01T02:30Z is 2027-02-28 23:30 in Brasília.
    expect(
      currentVersion("privacy-policy", new Date("2027-03-01T02:30:00Z"), CATALOG).version,
    ).toBe("2026-12-v1");
    expect(
      currentVersion("privacy-policy", new Date("2027-03-01T03:00:00Z"), CATALOG).version,
    ).toBe("2027-03-v2");
  });

  it("fails loudly when no version is in force yet", () => {
    expect(() => currentVersion("terms", new Date("2026-11-30T12:00:00Z"), CATALOG)).toThrow(
      "No terms version in force",
    );
  });

  it("knows only the published versions", () => {
    expect(isPublishedVersion("terms", "2026-12-v1")).toBe(true);
    expect(isPublishedVersion("terms", "../../etc/passwd")).toBe(false);
    expect(isPublishedVersion("privacy-policy", "2027-03-v2")).toBe(false);
  });

  it("has a Markdown file for every catalog entry, without the review comment", async () => {
    for (const entry of LEGAL_DOCUMENTS) {
      const body = await readLegalDocument(entry.kind, entry.version);
      expect(body.startsWith("# ")).toBe(true);
      expect(body).toContain(`Versão ${entry.version}`);
      expect(body).not.toContain("RASCUNHO");
    }
  });

  it("states the request channel and the 15-day answer in the policy (BR21.14, NFR7.19)", async () => {
    const policy = await readLegalDocument("privacy-policy", "2026-12-v1");
    expect(policy).toContain("Respondemos em até 15 dias");
    expect(policy).toContain("5 semanas");
    expect(policy).toMatch(/Resend[\s\S]*Vercel|Vercel[\s\S]*Resend/);
  });

  it("makes the policy 2026-12-v2 current from 2026-12-10 in Brasília, with the same terms (intent 261206, U7: BR3.1)", () => {
    expect(currentVersions(new Date("2026-12-10T02:59:00Z"))).toEqual({
      policyVersion: "2026-12-v1",
      termsVersion: "2026-12-v1",
    });
    expect(currentVersions(new Date("2026-12-10T03:00:00Z"))).toEqual({
      policyVersion: "2026-12-v2",
      termsVersion: "2026-12-v1",
    });
    expect(currentVersion("privacy-policy", new Date("2026-12-10T12:00:00Z")).whatChanged).toBe(
      "A política agora trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado.",
    );
  });

  it("makes the policy 2026-12-v3 current from 2026-12-11 in Brasília, with the same terms (intent 261211, FR6.1, FR6.2)", () => {
    // 2026-12-11T02:59Z is still 2026-12-10 in Brasília: the v2 stays current on the eve.
    expect(currentVersions(new Date("2026-12-11T02:59:00Z"))).toEqual({
      policyVersion: "2026-12-v2",
      termsVersion: "2026-12-v1",
    });
    expect(currentVersions(new Date("2026-12-11T03:00:00Z"))).toEqual({
      policyVersion: "2026-12-v3",
      termsVersion: "2026-12-v1",
    });
    expect(currentVersion("privacy-policy", new Date("2026-12-12T12:00:00Z")).whatChanged).toBe(
      "A política agora explica os cookies que o Orçabeto usa.",
    );
  });

  it("keeps the policy 2026-12-v2 published and unchanged beside the v3 (BR21.4)", async () => {
    expect(isPublishedVersion("privacy-policy", "2026-12-v2")).toBe(true);
    const v2 = await readLegalDocument("privacy-policy", "2026-12-v2");
    expect(v2).toContain("Versão 2026-12-v2, em vigor desde 10 de dezembro de 2026.");
    expect(v2).not.toContain("## Cookies");
    const v3 = await readLegalDocument("privacy-policy", "2026-12-v3");
    expect(v3).toContain("Versão 2026-12-v3, em vigor desde 11 de dezembro de 2026.");
  });

  it("covers the VR/VA data, who sees it and its deletion in the policy 2026-12-v2 (NFR2.52)", async () => {
    const policy = await readLegalDocument("privacy-policy", "2026-12-v2");
    expect(policy).toContain("**VR e VA:**");
    expect(policy).toContain("as recargas que você lança");
    expect(policy).toContain('só com a\n  marca "VR/VA"');
    expect(policy).toContain("os benefícios com as recargas");
    expect(policy).toContain("Respondemos em até 15 dias");
    expect(policy).toContain("5 semanas");
  });

  it("refuses to read a version that is not in the catalog", async () => {
    await expect(readLegalDocument("terms", "2099-01-v9")).rejects.toThrow("Unknown terms version");
  });
});
