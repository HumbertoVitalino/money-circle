import { describe, expect, it, vi } from "vitest";
import { ok, validation } from "@/shared-kernel/result";
import { RedeleteFailedError, redeleteAccounts } from "./redelete-accounts";

const BACKUP = new Date("2026-12-01T03:00:00.000Z");
const A = "aaaaaaaa-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const B = "bbbbbbbb-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const C = "cccccccc-1c2b-4c3d-9e8f-0a1b2c3d4e5f";

function deps(existing: string[]) {
  const sessions: string[] = [];
  return {
    sessions,
    personExists: vi.fn(async (id: string) => existing.includes(id)),
    openTemporarySession: vi.fn(async (id: string) => {
      sessions.push(id);
      return { personId: id, sessionId: `${id.slice(0, 8)}-0000-4000-8000-000000000000` };
    }),
    deleteWithSession: vi.fn(async () => ok({ deleted: true })),
  };
}

describe("redeleteAccounts (security-design §11, NFR12.3)", () => {
  it("deletes again whoever was deleted after the backup and exists in the restored base", async () => {
    const d = deps([A, B]);
    const report = await redeleteAccounts(
      [
        { personId: A, deletedAt: new Date("2026-12-02T10:00:00.000Z") },
        { personId: B, deletedAt: new Date("2026-12-03T10:00:00.000Z") },
      ],
      BACKUP,
      d,
    );
    expect(report).toEqual({ redeleted: 2, absent: 0, beforeBackup: 0 });
    expect(d.sessions).toEqual([A, B]);
    expect(d.deleteWithSession).toHaveBeenCalledWith(expect.objectContaining({ personId: A }));
  });

  it("skips who is absent from the restored base and who was deleted before the backup", async () => {
    const d = deps([A]);
    const report = await redeleteAccounts(
      [
        { personId: A, deletedAt: new Date("2026-11-30T10:00:00.000Z") },
        { personId: B, deletedAt: new Date("2026-12-02T10:00:00.000Z") },
      ],
      BACKUP,
      d,
    );
    expect(report).toEqual({ redeleted: 0, absent: 1, beforeBackup: 1 });
    expect(d.openTemporarySession).not.toHaveBeenCalled();
  });

  it("counts an entry deleted exactly at the backup moment as already absent from it", async () => {
    const d = deps([A]);
    const report = await redeleteAccounts([{ personId: A, deletedAt: BACKUP }], BACKUP, d);
    expect(report.beforeBackup).toBe(1);
  });

  it("counts 'already deleted' (deleted: false) as absent", async () => {
    const d = deps([A]);
    d.deleteWithSession.mockResolvedValueOnce(ok({ deleted: false }));
    const report = await redeleteAccounts(
      [{ personId: A, deletedAt: new Date("2026-12-02T00:00:00.000Z") }],
      BACKUP,
      d,
    );
    expect(report).toEqual({ redeleted: 0, absent: 1, beforeBackup: 0 });
  });

  it("stops at the first failure and tells what was already done", async () => {
    const d = deps([A, B, C]);
    d.deleteWithSession
      .mockResolvedValueOnce(ok({ deleted: true }))
      .mockRejectedValueOnce(new Error("database down"));
    const entries = [A, B, C].map((personId) => ({
      personId,
      deletedAt: new Date("2026-12-02T00:00:00.000Z"),
    }));
    const failure = await redeleteAccounts(entries, BACKUP, d).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(RedeleteFailedError);
    expect(failure).toMatchObject({ personIndex: 1, done: { redeleted: 1 } });
    expect((failure as Error).cause).toBeInstanceOf(Error);
    expect(d.sessions).toEqual([A, B]);
  });

  it("treats a refusal of the use case as a failure", async () => {
    const d = deps([A]);
    d.deleteWithSession.mockResolvedValueOnce(validation("confirmation", "x"));
    await expect(
      redeleteAccounts(
        [{ personId: A, deletedAt: new Date("2026-12-02T00:00:00.000Z") }],
        BACKUP,
        d,
      ),
    ).rejects.toBeInstanceOf(RedeleteFailedError);
  });
});
