import { describe, expect, it } from "vitest";
import { SEED_ACCEPTED_VERSIONS } from "../../../scripts/seed-reference-versions.mjs";
import { currentVersions } from "./catalog";

// Intent 261206, U7 (BR3.1, NFR10.16): the seed of homologação accepts, for the fixed test
// account, exactly the versions in force; otherwise the delivery check stops at "Antes de começar".
describe("versions accepted by the reference seed", () => {
  it("are the current versions of the catalog", () => {
    expect({ ...SEED_ACCEPTED_VERSIONS }).toEqual(currentVersions(new Date()));
  });

  // Intent 261211 (FR6.2): the policy 2026-12-v3, with the "Cookies" section.
  it("are the versions in force from the effective date of the policy 2026-12-v3", () => {
    expect({ ...SEED_ACCEPTED_VERSIONS }).toEqual(
      currentVersions(new Date("2026-12-11T03:00:00Z")),
    );
    expect(SEED_ACCEPTED_VERSIONS.policyVersion).toBe("2026-12-v3");
  });

  it("are not the versions of the eve, when the policy 2026-12-v2 was still in force", () => {
    expect({ ...SEED_ACCEPTED_VERSIONS }).not.toEqual(
      currentVersions(new Date("2026-12-11T02:59:00Z")),
    );
  });
});
