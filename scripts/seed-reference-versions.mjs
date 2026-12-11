// Intent 261206, U7 (BR3.1, NFR10.16): the versions of the legal texts the seed of homologação
// accepts for the fixed test account, so the delivery check never stops at "Antes de começar".
// Kept apart from seed-dashboard-reference.mjs, which runs on import, so a unit test
// (src/account/legal/seed-versions.test.ts) compares them with currentVersions of the catalog: a
// new version in the catalog without this list updated fails the CI before the delivery.
export const SEED_ACCEPTED_VERSIONS = Object.freeze({
  policyVersion: "2026-12-v2",
  termsVersion: "2026-12-v1",
});
