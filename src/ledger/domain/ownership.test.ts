import { describe, expect, it } from "vitest";
import {
  type ConfirmationInput,
  type ConfirmationStatus,
  confirmationSentence,
  decideConfirmation,
  needsReconfirm,
  OWNERSHIP_KINDS,
  type Ownership,
  optionKey,
  ownershipOptions,
  reconfirmSentence,
  resolveOwnership,
  rowMark,
  shareRule,
} from "./ownership";

// Intent 261206, U3: the rules of "de quem é" (BR1.1 to BR1.6), the table of cases of the
// confirmation (BR2.1, BR3.1 to BR3.5), the warning (BR3.4), the share rule (BR7.4) and the marks
// of each point of view (BR7.3, BR6.3). AC2.1.x, AC2.2.x, AC2.3.x.
const ANA = "00000000-0000-4000-8000-00000000000a";
const BETO = "00000000-0000-4000-8000-00000000000b";
const CAIO = "00000000-0000-4000-8000-00000000000c";
const GONE = "00000000-0000-4000-8000-00000000000d";
const NOW = "2026-12-07T10:00:00.000Z";
const BEFORE = "2026-12-01T10:00:00.000Z";

describe("resolveOwnership (BR1.1 to BR1.3, BR1.6)", () => {
  const shared = {
    organizerKind: "shared" as const,
    authorMembershipId: ANA,
    activeMembershipIds: [ANA, BETO, CAIO],
  };

  it("Pessoal has no choice; asking for one is refused (BR1.2)", () => {
    expect(resolveOwnership({ ...shared, organizerKind: "personal" })).toEqual({
      ok: true,
      value: null,
    });
    const refused = resolveOwnership({
      ...shared,
      organizerKind: "personal",
      requested: { ownership: "split", ownerMembershipId: null },
    });
    expect(refused).toMatchObject({ ok: false, error: { reason: "ownership.notAllowed" } });
  });

  it("a shared organizer starts at Dividida (BR1.1)", () => {
    expect(resolveOwnership(shared)).toEqual({
      ok: true,
      value: { ownership: "split", ownerMembershipId: null },
    });
  });

  it("split and author drop any named membership", () => {
    expect(
      resolveOwnership({ ...shared, requested: { ownership: "author", ownerMembershipId: BETO } }),
    ).toEqual({ ok: true, value: { ownership: "author", ownerMembershipId: null } });
  });

  it.each([
    ["not an object", "member"],
    ["an unknown kind", { ownership: "individual" }],
    ["a number", { ownership: 3 }],
  ])("refuses %s as ownership.invalid", (_, requested) => {
    expect(resolveOwnership({ ...shared, requested })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fields: [{ field: "ownership", reason: "ownership.invalid" }] },
    });
  });

  it.each([
    ["without a membership", undefined],
    ["with a malformed id", "beto"],
    ["naming the author (BR1.3)", ANA],
    ["naming someone not active", GONE],
  ])("refuses Só de [nome] %s as ownership.memberInvalid", (_, owner) => {
    expect(
      resolveOwnership({ ...shared, requested: { ownership: "member", ownerMembershipId: owner } }),
    ).toMatchObject({ ok: false, error: { reason: "ownership.memberInvalid" } });
  });

  it("with one active member there is no Só de [nome] (BR1.6)", () => {
    const alone = { ...shared, activeMembershipIds: [ANA] };
    expect(
      resolveOwnership({ ...alone, requested: { ownership: "member", ownerMembershipId: BETO } }),
    ).toMatchObject({ ok: false });
  });

  it("accepts another active member, and a stored one sent again after she left", () => {
    expect(
      resolveOwnership({ ...shared, requested: { ownership: "member", ownerMembershipId: BETO } }),
    ).toEqual({ ok: true, value: { ownership: "member", ownerMembershipId: BETO } });
    expect(
      resolveOwnership({
        ...shared,
        requested: { ownership: "member", ownerMembershipId: GONE },
        stored: { ownership: "member", ownerMembershipId: GONE },
      }),
    ).toEqual({ ok: true, value: { ownership: "member", ownerMembershipId: GONE } });
  });

  it("without the list of members, leaves the named membership to the database (NFR7.14) but still refuses the author", () => {
    const unknown = { ...shared, activeMembershipIds: null };
    expect(
      resolveOwnership({ ...unknown, requested: { ownership: "member", ownerMembershipId: GONE } }),
    ).toEqual({ ok: true, value: { ownership: "member", ownerMembershipId: GONE } });
    expect(
      resolveOwnership({ ...unknown, requested: { ownership: "member", ownerMembershipId: ANA } }),
    ).toMatchObject({ ok: false, error: { reason: "ownership.memberInvalid" } });
  });
});

describe("ownershipOptions (BR1.4, BR1.6)", () => {
  const members = [
    { membershipId: ANA, name: "Ana" },
    { membershipId: BETO, name: "Beto" },
    { membershipId: CAIO, name: "Caio" },
  ];

  it("for the author: Dividida, Só minha and Só de each other member", () => {
    const options = ownershipOptions({
      viewerMembershipId: ANA,
      author: { membershipId: ANA, name: "Ana" },
      activeMembers: members,
    });
    expect(options.map((o) => o.label)).toEqual([
      "Dividida",
      "Só minha",
      "Só de Beto",
      "Só de Caio",
    ]);
    expect(options[1]?.choice).toEqual({ ownership: "author", ownerMembershipId: null });
    expect(options[2]?.choice).toEqual({ ownership: "member", ownerMembershipId: BETO });
  });

  it("for another member: Só de [author], Só minha as member and the others", () => {
    const options = ownershipOptions({
      viewerMembershipId: BETO,
      author: { membershipId: ANA, name: "Ana" },
      activeMembers: members,
    });
    expect(options.map((o) => o.label)).toEqual([
      "Dividida",
      "Só de Ana",
      "Só minha",
      "Só de Caio",
    ]);
    expect(options[1]?.choice.ownership).toBe("author");
    expect(options[2]?.choice).toEqual({ ownership: "member", ownerMembershipId: BETO });
  });

  it("with one active member, no Só de (BR1.6); an author who left is ex-membro", () => {
    expect(
      ownershipOptions({
        viewerMembershipId: ANA,
        author: { membershipId: ANA, name: "Ana" },
        activeMembers: [{ membershipId: ANA, name: "Ana" }],
      }).map((o) => o.label),
    ).toEqual(["Dividida", "Só minha"]);
    expect(
      ownershipOptions({ viewerMembershipId: BETO, author: null, activeMembers: members })[1]
        ?.label,
    ).toBe("Só de ex-membro");
  });

  it("says who the expense becomes 100% of and whether she must confirm (BR2.1, BR3.3 b, BR9.1)", () => {
    const forAuthor = ownershipOptions({
      viewerMembershipId: ANA,
      author: { membershipId: ANA, name: "Ana" },
      activeMembers: members,
    });
    expect(forAuthor.map((o) => [o.key, o.name, o.asksConfirmation])).toEqual([
      ["split", null, false],
      ["author", null, false],
      [`member:${BETO}`, "Beto", true],
      [`member:${CAIO}`, "Caio", true],
    ]);
    const forBeto = ownershipOptions({
      viewerMembershipId: BETO,
      author: { membershipId: ANA, name: "Ana" },
      activeMembers: members,
    });
    // "Só de Ana" is the author's own and "Só minha" names Beto himself: neither asks.
    expect(forBeto.map((o) => [o.name, o.asksConfirmation])).toEqual([
      [null, false],
      ["Ana", false],
      [null, false],
      ["Caio", true],
    ]);
  });

  it("optionKey finds the option of a stored value", () => {
    expect(optionKey({ ownership: "split", ownerMembershipId: null })).toBe("split");
    expect(optionKey({ ownership: "member", ownerMembershipId: BETO })).toBe(`member:${BETO}`);
  });
});

describe("decideConfirmation (BR2.1, BR3.1 to BR3.5)", () => {
  const base: ConfirmationInput = {
    oldOwnership: "split",
    oldOwner: null,
    oldStatus: null,
    oldAnsweredAt: null,
    newOwnership: "member",
    newOwner: BETO,
    reopened: false,
    writer: ANA,
    namedActive: true,
    now: NOW,
  };
  const confirmedForBeto = {
    oldOwnership: "member" as const,
    oldOwner: BETO,
    oldStatus: "confirmed" as const,
    oldAnsweredAt: BEFORE,
  };

  it("not member: no confirmation", () => {
    expect(decideConfirmation({ ...base, newOwnership: "author", newOwner: null })).toEqual({
      status: null,
      answeredAt: null,
    });
    expect(decideConfirmation({ ...base, newOwnership: null, newOwner: null })).toEqual({
      status: null,
      answeredAt: null,
    });
  });

  it("becomes member by someone else: pending (BR2.1)", () => {
    expect(decideConfirmation(base)).toEqual({ status: "pending", answeredAt: null });
  });

  it("the named person names herself: confirmed now (BR3.3 b)", () => {
    expect(decideConfirmation({ ...base, writer: BETO })).toEqual({
      status: "confirmed",
      answeredAt: NOW,
    });
  });

  it("naming an ended membership: refused now (BR3.5)", () => {
    expect(decideConfirmation({ ...base, namedActive: false })).toEqual({
      status: "refused",
      answeredAt: NOW,
    });
  });

  it("another named membership counts as a new choice", () => {
    expect(decideConfirmation({ ...base, ...confirmedForBeto, newOwner: CAIO })).toEqual({
      status: "pending",
      answeredAt: null,
    });
  });

  it("description or category only: unchanged (BR3.2)", () => {
    expect(decideConfirmation({ ...base, ...confirmedForBeto })).toEqual({
      status: "confirmed",
      answeredAt: BEFORE,
    });
  });

  it("the named person changes amount or date: unchanged (BR3.3 a)", () => {
    expect(
      decideConfirmation({ ...base, ...confirmedForBeto, reopened: true, writer: BETO }),
    ).toEqual({ status: "confirmed", answeredAt: BEFORE });
    expect(
      decideConfirmation({
        ...base,
        ...confirmedForBeto,
        oldStatus: "pending",
        oldAnsweredAt: null,
        reopened: true,
        writer: BETO,
      }),
    ).toEqual({ status: "pending", answeredAt: null });
  });

  it("reopened by someone else: pending, or refused once the membership ended (BR3.1, BR3.5)", () => {
    expect(decideConfirmation({ ...base, ...confirmedForBeto, reopened: true })).toEqual({
      status: "pending",
      answeredAt: null,
    });
    expect(
      decideConfirmation({ ...base, ...confirmedForBeto, reopened: true, namedActive: false }),
    ).toEqual({ status: "refused", answeredAt: NOW });
  });

  it("a writer without membership never confirms for anyone", () => {
    expect(decideConfirmation({ ...base, writer: null })).toEqual({
      status: "pending",
      answeredAt: null,
    });
  });

  // The table of NFR8.7: 3 choices × 3 situations × writer × active or ended × reopen.
  const situations: (ConfirmationStatus | null)[] = ["pending", "confirmed", "refused"];
  const writers = [BETO, ANA, CAIO];
  const cases = OWNERSHIP_KINDS.flatMap((choice) =>
    situations.flatMap((status) =>
      writers.flatMap((writer) =>
        [true, false].flatMap((namedActive) =>
          [true, false].map((reopened) => ({ choice, status, writer, namedActive, reopened })),
        ),
      ),
    ),
  );

  it.each(cases)("table: %o", ({ choice, status, writer, namedActive, reopened }) => {
    const outcome = decideConfirmation({
      oldOwnership: "member",
      oldOwner: BETO,
      oldStatus: status,
      oldAnsweredAt: status === "pending" ? null : BEFORE,
      newOwnership: choice as Ownership,
      newOwner: choice === "member" ? BETO : null,
      reopened,
      writer,
      namedActive,
      now: NOW,
    });
    if (choice !== "member") {
      expect(outcome).toEqual({ status: null, answeredAt: null });
    } else if (!reopened || writer === BETO) {
      expect(outcome.status).toBe(status);
    } else {
      expect(outcome.status).toBe(namedActive ? "pending" : "refused");
    }
    // A pending row never carries an answer time; any other status does.
    expect(outcome.answeredAt === null).toBe(
      outcome.status === null || outcome.status === "pending",
    );
  });
});

describe("needsReconfirm (BR3.4)", () => {
  const stored = {
    ownership: "member" as const,
    ownerMembershipId: BETO,
    confirmationStatus: "confirmed" as const,
  };
  const next = { ownership: "member" as const, ownerMembershipId: BETO };

  it("warns when someone else changes amount or date of a confirmed row", () => {
    expect(needsReconfirm({ stored, next, reopened: true, writer: ANA })).toBe(true);
  });

  it.each([
    ["the named person writes", { stored, next, reopened: true, writer: BETO }],
    ["nothing reopens", { stored, next, reopened: false, writer: ANA }],
    [
      "the row waits already",
      {
        stored: { ...stored, confirmationStatus: "pending" as const },
        next,
        reopened: true,
        writer: ANA,
      },
    ],
    [
      "another person is named",
      { stored, next: { ...next, ownerMembershipId: CAIO }, reopened: true, writer: ANA },
    ],
    [
      "the choice leaves member",
      {
        stored,
        next: { ownership: "split" as const, ownerMembershipId: null },
        reopened: true,
        writer: ANA,
      },
    ],
  ])("no warning when %s", (_, input) => {
    expect(needsReconfirm(input)).toBe(false);
  });
});

describe("shareRule (BR7.4)", () => {
  const expense = {
    organizerKind: "shared" as const,
    authorMembershipId: ANA,
    ownerMembershipId: null,
    confirmationStatus: null,
    viewerMembershipId: ANA,
  };

  it.each([
    ["Pessoal", { ...expense, organizerKind: "personal" as const, ownership: null }, "full"],
    ["Dividida", { ...expense, ownership: "split" as const }, "split"],
    ["her own Só minha", { ...expense, ownership: "author" as const }, "full"],
    [
      "another's Só minha",
      { ...expense, ownership: "author" as const, viewerMembershipId: BETO },
      "zero",
    ],
    [
      "Só de [ela] confirmed",
      {
        ...expense,
        ownership: "member" as const,
        ownerMembershipId: BETO,
        confirmationStatus: "confirmed" as const,
        viewerMembershipId: BETO,
      },
      "full",
    ],
    [
      "Só de [ela] pending",
      {
        ...expense,
        ownership: "member" as const,
        ownerMembershipId: BETO,
        confirmationStatus: "pending" as const,
        viewerMembershipId: BETO,
      },
      "zero",
    ],
    [
      "Só de [ela] refused",
      {
        ...expense,
        ownership: "member" as const,
        ownerMembershipId: BETO,
        confirmationStatus: "refused" as const,
        viewerMembershipId: BETO,
      },
      "zero",
    ],
    [
      "Só de [outra] confirmed",
      {
        ...expense,
        ownership: "member" as const,
        ownerMembershipId: BETO,
        confirmationStatus: "confirmed" as const,
      },
      "zero",
    ],
  ])("%s", (_, input, rule) => {
    expect(shareRule(input)).toBe(rule);
  });
});

describe("rowMark (BR7.3, BR6.3)", () => {
  const names = new Map([
    [ANA, "Ana"],
    [BETO, "Beto"],
  ]);
  const row = {
    ownership: "member" as const,
    authorMembershipId: ANA,
    ownerMembershipId: BETO,
    confirmationStatus: "pending" as const,
    ownerEnded: false,
    nameOf: (id: string) => names.get(id) ?? null,
  };

  it("pending: for the named person and for the others", () => {
    expect(rowMark({ ...row, viewerMembershipId: BETO })).toBe("aguardando sua confirmação");
    expect(rowMark({ ...row, viewerMembershipId: ANA })).toBe("aguardando confirmação de Beto");
    expect(rowMark({ ...row, viewerMembershipId: CAIO })).toBe("aguardando confirmação de Beto");
  });

  it("refused: by name, or the exit mark (BR6.3)", () => {
    const refused = { ...row, confirmationStatus: "refused" as const, viewerMembershipId: ANA };
    expect(rowMark(refused)).toBe("recusado por Beto");
    expect(rowMark({ ...refused, ownerEnded: true, nameOf: () => null })).toBe(
      "recusado: ex-membro saiu do organizador",
    );
  });

  it("confirmed and author: Só de [nome]; split and Pessoal: none", () => {
    expect(rowMark({ ...row, confirmationStatus: "confirmed", viewerMembershipId: ANA })).toBe(
      "Só de Beto",
    );
    expect(
      rowMark({
        ...row,
        ownership: "author",
        ownerMembershipId: null,
        confirmationStatus: null,
        viewerMembershipId: BETO,
      }),
    ).toBe("Só de Ana");
    expect(rowMark({ ...row, ownership: "split", viewerMembershipId: ANA })).toBeNull();
    expect(rowMark({ ...row, ownership: null, viewerMembershipId: null })).toBeNull();
  });

  it("a name no longer known is ex-membro", () => {
    expect(
      rowMark({
        ...row,
        confirmationStatus: "confirmed",
        viewerMembershipId: ANA,
        nameOf: () => null,
      }),
    ).toBe("Só de ex-membro");
  });
});

describe("sentences (BR9.1, BR3.4)", () => {
  it("names the person", () => {
    expect(confirmationSentence("Ana")).toBe(
      "Ana precisa confirmar este gasto. Até lá ele não desconta de ninguém.",
    );
    expect(reconfirmSentence("Ana")).toBe("Ana vai precisar confirmar este gasto de novo.");
  });
});
