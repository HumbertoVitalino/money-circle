// Where a person goes right after entering (intent 261220, FR4.2; decision 4 of the plan). One pure
// rule for every way in: email, Google, "Antes de começar" and the proxy. The legal texts come
// before anything (NFR2), since app.accept_invitation refuses a person without an active profile;
// then the open invitation; then the panel, which opens the guided steps when they apply (FR1.1).
// The invitation is in an HttpOnly cookie, so only the server can call this, and nothing here
// removes it: the accept does.

export type EntryLanding = "/antes-de-comecar" | "/convite" | "/painel";

export function entryLanding(facts: {
  /** The current versions of the legal texts are not accepted yet (or there is no profile). */
  acceptancePending: boolean;
  /** The invitation cookie holds a well-formed code. */
  hasInvite: boolean;
}): EntryLanding {
  if (facts.acceptancePending) return "/antes-de-comecar";
  return facts.hasInvite ? "/convite" : "/painel";
}
