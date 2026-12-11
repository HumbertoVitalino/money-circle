import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EVENT_ADDRESSES, type DomainEventType } from "./events.v1";
import { SUBSCRIPTIONS, UNITS_WITH_SUBSCRIBERS, eventBus } from "./registry";

// Contract 5, "Teste do catálogo": every subscriber wired in code appears in `x-subscribers`
// of its channel, in the same order, and every listed subscriber of a unit already wired is
// in the code.

interface CatalogChannel {
  address: string;
  publisher: string;
  subscribers: { name: string; unit: string | null }[];
}

/** Reads the `channels` section of the AsyncAPI copy (the subset of YAML it uses). */
function readCatalog(): Map<string, CatalogChannel> {
  const text = readFileSync(new URL("./catalog.asyncapi.yaml", import.meta.url), "utf8");
  const lines = text.split(/\r?\n/);
  const channels = new Map<string, CatalogChannel>();
  const start = lines.indexOf("channels:");
  let current: CatalogChannel | undefined;
  let inSubscribers = false;

  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (/^\S/.test(line)) break;
    const channel = /^ {2}(\w+):\s*$/.exec(line);
    if (channel?.[1]) {
      current = { address: "", publisher: "", subscribers: [] };
      channels.set(channel[1], current);
      inSubscribers = false;
      continue;
    }
    if (!current) continue;
    const field = /^ {4}([\w-]+):\s*(.*)$/.exec(line);
    if (field) {
      inSubscribers = field[1] === "x-subscribers";
      if (field[1] === "address") current.address = field[2] ?? "";
      if (field[1] === "x-publisher") current.publisher = field[2] ?? "";
      continue;
    }
    const item = /^ {6}- (.*)$/.exec(line);
    if (inSubscribers && item) {
      let value = (item[1] ?? "").trim();
      if (value === ">" || value === "|") {
        const folded: string[] = [];
        while (/^ {8}/.test(lines[i + 1] ?? "")) {
          i += 1;
          folded.push((lines[i] ?? "").trim());
        }
        value = folded.join(" ");
      }
      value = value.replace(/^'(.*)'$/, "$1");
      const name = value.split(":")[0]?.trim() ?? value;
      current.subscribers.push({ name, unit: /\((U\d+)\)/.exec(name)?.[1] ?? null });
    }
  }
  return channels;
}

const catalog = readCatalog();

describe("event catalog (contract 5)", () => {
  it("lists the five V1 channels with the addresses used in code", () => {
    expect([...catalog.keys()].sort()).toEqual(Object.keys(EVENT_ADDRESSES).sort());
    for (const [type, channel] of catalog) {
      expect(channel.address, type).toBe(EVENT_ADDRESSES[type as DomainEventType]);
      expect(channel.publisher, type).not.toBe("");
      expect(channel.subscribers.length, type).toBeGreaterThan(0);
    }
  });

  it("knows every subscriber wired in code, in the listed order", () => {
    for (const type of Object.keys(EVENT_ADDRESSES) as DomainEventType[]) {
      const listed = catalog.get(type)?.subscribers.map((s) => s.name) ?? [];
      const wired = eventBus.subscribersOf(type);
      for (const name of wired) expect(listed, `${type}: ${name}`).toContain(name);
      const listedOrderOfWired = listed.filter((name) => wired.includes(name));
      expect(wired, type).toEqual(listedOrderOfWired);
    }
  });

  it("wires every listed subscriber of the units already built", () => {
    for (const [type, channel] of catalog) {
      for (const subscriber of channel.subscribers) {
        if (subscriber.unit && UNITS_WITH_SUBSCRIBERS.includes(subscriber.unit)) {
          const wired = SUBSCRIPTIONS.filter((s) => s.channel === type).map((s) => s.subscriber);
          expect(wired, `${type}: ${subscriber.name}`).toContain(subscriber.name);
        }
      }
    }
  });

  it("delivers OrganizerDeleted to Categories (U2), then to the Ledger (U4), then to IncomeSplit (U6)", () => {
    expect(UNITS_WITH_SUBSCRIBERS).toContain("U2");
    expect(UNITS_WITH_SUBSCRIBERS).toContain("U4");
    expect(UNITS_WITH_SUBSCRIBERS).toContain("U6");
    expect(eventBus.subscribersOf("OrganizerDeleted")).toEqual([
      "Categories (U2)",
      "Ledger (U4)",
      "IncomeSplit (U6)",
    ]);
  });

  it("delivers MembershipEnded to IncomeSplit (U6), then to the Ledger (U3), then to Cards (U5) (BR20.9; intent 261206 BR6.1, BR2.6)", () => {
    expect(UNITS_WITH_SUBSCRIBERS).toContain("U5");
    expect(eventBus.subscribersOf("MembershipEnded")).toEqual([
      "IncomeSplit (U6)",
      "Ledger (U3)",
      "Cards (U5)",
    ]);
    expect(catalog.get("MembershipEnded")?.subscribers).toEqual([
      { name: "IncomeSplit (U6)", unit: "U6" },
      { name: "Ledger (U3)", unit: "U3" },
      { name: "Cards (U5)", unit: "U5" },
    ]);
  });

  it("delivers AccountDeleted to Organizers (U3), then to Cards (U5), then to PersonalIncome (U1), then to PersonalBalance (U4), then to Savings (U6), then to Benefits (U7), and states the order of OrganizerDeleted", () => {
    expect(UNITS_WITH_SUBSCRIBERS).toContain("U3");
    // Intent 261206 (BR5.4, ADR-018, NFR3.4): Organizers always before PersonalIncome; U5
    // (contract 10): Cards right after Organizers, in place of the Account reaction; U4 (BR8.4,
    // NFR3.33): PersonalBalance after them; U6 (BR3.3, NFR3.47): Savings right after
    // PersonalBalance, so nothing marks the person's balance again; U7 (BR4.3, NFR3.55): Benefits
    // right after Savings.
    expect(eventBus.subscribersOf("AccountDeleted")).toEqual([
      "Organizers (U3)",
      "Cards (U5)",
      "PersonalIncome (U1)",
      "PersonalBalance (U4)",
      "Savings (U6)",
      "Benefits (U7)",
    ]);
    const text = readFileSync(new URL("./catalog.asyncapi.yaml", import.meta.url), "utf8");
    expect(text).toContain(
      "x-order: publica antes de apagar convites, participações e o organizador, com a dona ainda ativa",
    );
  });

  it("reads the folded and quoted subscriber entries", () => {
    expect(catalog.get("AccountDeleted")?.subscribers.map((s) => s.name)).toEqual([
      "Organizers (U3)",
      "Cards (U5)",
      "PersonalIncome (U1)",
      "PersonalBalance (U4)",
      "Savings (U6)",
      "Benefits (U7)",
    ]);
    expect(catalog.get("AccountActivated")?.subscribers).toEqual([
      { name: "Organizers (U1)", unit: "U1" },
    ]);
  });
});
