// Account application: deletes again, after a backup restore, the accounts deleted after the
// date of that backup (security-design §11, NFR12.3). For each person of the list:
//   1. when she does not exist in the restored database, she is skipped;
//   2. a temporary session is written for her (as the database owner);
//   3. the same deletion use case runs inside her person transaction with that session; removing
//      her row in auth.users takes the temporary session with it.
// There is no second deletion path. The first failure stops the run and is thrown with what was
// already done, so the operator sees it and can run it again (it is idempotent).
import type { PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface DeletionLogEntry {
  personId: string;
  deletedAt: Date;
}

export interface RedeleteAccountsDeps {
  personExists: (personId: string) => Promise<boolean>;
  openTemporarySession: (personId: string) => Promise<PersonSession>;
  /** The delete-account use case in withPersonTransaction with this session. */
  deleteWithSession: (session: PersonSession) => Promise<Result<{ deleted: boolean }>>;
}

export interface RedeleteReport {
  redeleted: number;
  /** In the list but not in the restored database. */
  absent: number;
  /** Deleted on or before the backup date: the backup already lacks them. */
  beforeBackup: number;
}

export class RedeleteFailedError extends Error {
  override readonly name = "RedeleteFailedError";
  constructor(
    readonly personIndex: number,
    readonly done: RedeleteReport,
    options?: { cause?: unknown },
  ) {
    super(
      `Re-deletion failed at entry ${personIndex + 1}; ${done.redeleted} already re-deleted`,
      options,
    );
  }
}

export async function redeleteAccounts(
  entries: readonly DeletionLogEntry[],
  backupTakenAt: Date,
  deps: RedeleteAccountsDeps,
): Promise<RedeleteReport> {
  const report: RedeleteReport = { redeleted: 0, absent: 0, beforeBackup: 0 };
  for (const [index, entry] of entries.entries()) {
    if (entry.deletedAt.getTime() <= backupTakenAt.getTime()) {
      report.beforeBackup += 1;
      continue;
    }
    try {
      if (!(await deps.personExists(entry.personId))) {
        report.absent += 1;
        continue;
      }
      const session = await deps.openTemporarySession(entry.personId);
      const result = await deps.deleteWithSession(session);
      if (!result.ok) throw new Error(`delete-account refused: ${result.error.code}`);
      if (result.value.deleted) report.redeleted += 1;
      else report.absent += 1;
    } catch (error) {
      throw new RedeleteFailedError(index, { ...report }, { cause: error });
    }
  }
  return report;
}
