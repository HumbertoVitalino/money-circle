import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeSeries,
  currentMonth,
  ensureAs,
  monthsBetween,
  occurrencesOf,
  shiftMonth,
} from "../support/ledger";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// BR15.2, BR15.6, NFR1.13, NFR9.17, NFR10.10: "garantir o mês" against the local Supabase, with
// series stopped in the past arranged by the migration owner.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let caio: NamedPerson;
let month: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  month = await currentMonth(admin);
});

async function organizerWithCategory() {
  const casa = await arrangeShared(appServer, ana, "Casa");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${casa.organizerId}, 'Moradia', 'expense', true, 0)`;
  return { ...casa, categoryId };
}

async function seriesIn(
  casa: Awaited<ReturnType<typeof organizerWithCategory>>,
  input: { startMonth: string; dayOfMonth?: number; endMonth?: string },
) {
  return arrangeSeries(admin, {
    organizerId: casa.organizerId,
    authorMembershipId: casa.ownerMembershipId,
    categoryId: casa.categoryId,
    ...input,
  });
}

async function timed<T>(work: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await work();
  return { value, ms: performance.now() - started };
}

describe("garantir o mês (BR15.2, BR15.6)", () => {
  it("puts the day 31 on the last day of February and of 30-day months", async () => {
    const casa = await organizerWithCategory();
    const year = month.slice(0, 4);
    const seriesId = await seriesIn(casa, { startMonth: `${year}-01`, dayOfMonth: 31 });
    await ensureAs(appServer, ana, casa.organizerId, `${year}-04`);
    const leap = Number(year) % 4 === 0 && (Number(year) % 100 !== 0 || Number(year) % 400 === 0);
    expect((await occurrencesOf(admin, seriesId)).map((o) => o.date)).toEqual([
      `${year}-02-${leap ? "29" : "28"}`,
      `${year}-03-31`,
      `${year}-04-30`,
    ]);
  });

  it("never writes a month again, so an occurrence deleted only this month does not come back", async () => {
    const casa = await organizerWithCategory();
    const start = shiftMonth(month, -2);
    const seriesId = await seriesIn(casa, { startMonth: start });
    expect(await ensureAs(appServer, ana, casa.organizerId, month)).toBe(2);
    expect(await ensureAs(appServer, ana, casa.organizerId, month)).toBe(0);
    await admin`delete from app.transaction
                where recurring_series_id = ${seriesId} and occurrence_month = ${month}`;
    expect(await ensureAs(appServer, ana, casa.organizerId, month)).toBe(0);
    expect((await occurrencesOf(admin, seriesId)).map((o) => o.month)).toEqual([
      shiftMonth(month, -1),
    ]);
  });

  it("writes nothing for a month more than 12 months ahead, and nothing from the end month on", async () => {
    const casa = await organizerWithCategory();
    const ended = await seriesIn(casa, { startMonth: month, endMonth: shiftMonth(month, 3) });
    const open = await seriesIn(casa, { startMonth: month });
    expect(await ensureAs(appServer, ana, casa.organizerId, shiftMonth(month, 13))).toBe(0);
    expect(await occurrencesOf(admin, open)).toEqual([]);
    expect(await ensureAs(appServer, ana, casa.organizerId, shiftMonth(month, 12))).toBe(14);
    expect((await occurrencesOf(admin, ended)).map((o) => o.month)).toEqual([
      shiftMonth(month, 1),
      shiftMonth(month, 2),
    ]);
  });

  it("writes the 72 occurrences of a series stopped for 60 months in up to 500 ms (NFR1.13)", async () => {
    const casa = await organizerWithCategory();
    const start = shiftMonth(month, -60);
    const seriesId = await seriesIn(casa, { startMonth: start });
    const target = shiftMonth(month, 12);
    const { value, ms } = await timed(() => ensureAs(appServer, ana, casa.organizerId, target));
    expect(value).toBe(72);
    expect(ms).toBeLessThan(500);
    expect((await occurrencesOf(admin, seriesId)).map((o) => o.month)).toEqual(
      monthsBetween(shiftMonth(start, 1), target),
    );
  });

  it("writes the 132 occurrences of a series stopped for 120 months, none missing (NFR10.10)", async () => {
    const casa = await organizerWithCategory();
    const start = shiftMonth(month, -120);
    const seriesId = await seriesIn(casa, { startMonth: start });
    const target = shiftMonth(month, 12);
    expect(await ensureAs(appServer, ana, casa.organizerId, target)).toBe(132);
    expect((await occurrencesOf(admin, seriesId)).map((o) => o.month)).toEqual(
      monthsBetween(shiftMonth(start, 1), target),
    );
  });

  it("writes 30 series stopped for 5 years in up to 2 s, then answers an already written month in up to 50 ms", async () => {
    const casa = await organizerWithCategory();
    const start = shiftMonth(month, -60);
    for (let i = 0; i < 30; i += 1) await seriesIn(casa, { startMonth: start, dayOfMonth: i + 1 });
    await admin`vacuum analyze app.recurring_series`;
    const target = shiftMonth(month, 12);
    const first = await timed(() => ensureAs(appServer, ana, casa.organizerId, target));
    expect(first.value).toBe(30 * 72);
    expect(first.ms).toBeLessThan(2_000);
    const again = await timed(() => ensureAs(appServer, ana, casa.organizerId, target));
    expect(again.value).toBe(0);
    expect(again.ms).toBeLessThan(50);
  });

  it("writes each occurrence once when two members open the same month at the same time (NFR9.17)", async () => {
    const casa = await organizerWithCategory();
    await arrangeMember(admin, casa.organizerId, caio);
    const start = shiftMonth(month, -24);
    const ids = [];
    for (let i = 0; i < 5; i += 1) ids.push(await seriesIn(casa, { startMonth: start }));
    const counts = await Promise.all([
      ensureAs(appServer, ana, casa.organizerId, month),
      ensureAs(appServer, caio, casa.organizerId, month),
    ]);
    expect(counts[0]! + counts[1]!).toBe(5 * 24);
    for (const id of ids) {
      expect((await occurrencesOf(admin, id)).map((o) => o.month)).toEqual(
        monthsBetween(shiftMonth(start, 1), month),
      );
    }
  });
});
