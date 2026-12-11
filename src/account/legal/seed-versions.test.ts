import { describe, expect, it } from "vitest";
import { SEED_ACCEPTED_VERSIONS } from "../../../scripts/seed-reference-versions.mjs";
import { currentVersions } from "./catalog";

// Intent 261206, U7 (BR3.1, NFR10.16): the seed of homologação accepts, for the fixed test
// account, exactly the versions in force; otherwise the delivery check stops at "Antes de começar".
describe("versions accepted by the reference seed", () => {
  it("are the current versions of the catalog", () => {
    expect({ ...SEED_ACCEPTED_VERSIONS }).toEqual(currentVersions(new Date()));
  });

  it("are the versions in force from the effective date of the policy 2026-12-v2", () => {
    expect({ ...SEED_ACCEPTED_VERSIONS }).toEqual(
      currentVersions(new Date("2026-12-10T03:00:00Z")),
    );
  });
});
