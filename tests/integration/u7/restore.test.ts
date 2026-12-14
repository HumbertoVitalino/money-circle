import { execSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DeletionLogEntry } from "@/account/application/redelete-accounts";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import {
  exportDeletionLog,
  formatDeletionList,
  parseDeletionList,
  readDeletionFile,
  runRedelete,
} from "../../../scripts/ops-redelete";
import { adminSql, appServerSql, type Sql } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  type SplitCasa,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// NFR12.3, security-design §11: a backup restored after an account deletion must not bring the
// account back. Against the local Supabase: back up the data of `app` and `auth` (as backup.sh
// does), delete Ana, restore the backup into the migrated database (as backup.md does) and run
// ops:redelete, once with the list read from the database before the restore and once with the
// encrypted file a newer backup would have exported. Integration files run one at a time, so
// replacing the whole data set here does not disturb other files.
const admin = adminSql();
const appServer = appServerSql();
const ownerUrl = process.env.LOCAL_DB_ADMIN_URL ?? "";
const PASSPHRASE = "restore-test-passphrase";

let work = "";
let dumpPath = "";
let backupTakenAt = new Date(0);
let casa: SplitCasa;
let ana: SplitCasa["members"][0];
let totalsBefore: { total: number; rows: number };
let currentList: DeletionLogEntry[] = [];
let exportedFile = "";

async function sharedTotals(sql: Sql, organizerId: string) {
  const [row] = await sql<{ total: number; rows: number }[]>`
    select coalesce(sum(amount_cents), 0)::int as total, count(*)::int as rows
    from app.transaction where organizer_id = ${organizerId}`;
  return row!;
}

async function anaRows() {
  const [row] = await admin<Record<string, number>[]>`
    select (select count(*)::int from auth.users where id = ${ana.person.id}) as users,
           (select count(*)::int from app.user_profile where person_id = ${ana.person.id}) as profiles,
           (select count(*)::int from app.membership where person_id = ${ana.person.id}) as memberships,
           (select count(*)::int from app.organizer where personal_owner_id = ${ana.person.id}) as personal`;
  return row!;
}

/** The data-only dump of `app` and `auth`, as scripts/backup.sh takes it. */
function backup(): void {
  execSync(`npx supabase db dump --schema app,auth --data-only --file "${dumpPath}"`, {
    stdio: "ignore",
  });
}

/**
 * Replaces the data of every dumped table with the backup's, as docs/operacao/backup.md:
 * `truncate ... cascade`, which also empties private.admin (it references app.user_profile and the
 * backup leaves `private` out).
 */
async function restore(): Promise<void> {
  const dump = readFileSync(dumpPath, "utf8");
  const tables = [
    ...dump.matchAll(/Data for Name: ([a-z_]+); Type: TABLE DATA; Schema: ([a-z]+);/g),
  ].map(([, table, schema]) => `${schema}.${table}`);
  // psql meta-commands of pg_dump 17 (\restrict) are not SQL.
  const statements = dump
    .split(/\r?\n/)
    .filter((line) => !line.startsWith("\\"))
    .join("\n");
  const owner = postgres(ownerUrl, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await owner.begin(async (tx) => {
      await tx.unsafe(`truncate ${tables.join(", ")} cascade`);
      await tx.unsafe(statements);
      await tx.unsafe("set session_replication_role = origin");
    });
  } finally {
    await owner.end({ timeout: 5 });
  }
}

beforeAll(async () => {
  work = mkdtempSync(join(tmpdir(), "orcabeto-restore-"));
  dumpPath = join(work, "data.sql");

  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  ana = casa.members[0]!;
  const past = shiftMonth(await currentMonth(admin), -1);
  await arrangeIncomes(appServer, casa, past, [300_000, 200_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 90_000 });
  totalsBefore = await sharedTotals(admin, casa.organizerId);

  backupTakenAt = new Date();
  backup();

  expect(await deleteAccountFor(ana.person, { confirmation: "EXCLUIR" })).toEqual({
    ok: true,
    value: { deleted: true },
  });

  // Before restoring: the list of the current database, and the file a newer backup exported.
  currentList = await exportDeletionLog(ownerUrl);
  exportedFile = join(work, "exclusoes-nova.csv.enc");
  const encrypted = spawnSync(
    "openssl",
    [
      "enc",
      "-aes-256-cbc",
      "-pbkdf2",
      "-iter",
      "600000",
      "-salt",
      "-out",
      exportedFile,
      "-pass",
      "env:BACKUP_PASSPHRASE",
    ],
    {
      input: formatDeletionList(currentList),
      env: { ...process.env, BACKUP_PASSPHRASE: PASSPHRASE },
    },
  );
  expect(encrypted.status).toBe(0);
}, 180_000);

afterAll(async () => {
  rmSync(work, { recursive: true, force: true });
  await closeDatabase();
});

describe("restoring a backup does not bring deleted accounts back (NFR12.3)", () => {
  it("lists Ana as deleted after the backup, in the database and in the exported file", async () => {
    expect(currentList.some((entry) => entry.personId === ana.person.id)).toBe(true);
    const previous = process.env.BACKUP_PASSPHRASE;
    process.env.BACKUP_PASSPHRASE = PASSPHRASE;
    try {
      const fromFile = parseDeletionList(readDeletionFile(exportedFile));
      expect(fromFile).toEqual(currentList);
    } finally {
      if (previous === undefined) delete process.env.BACKUP_PASSPHRASE;
      else process.env.BACKUP_PASSPHRASE = previous;
    }
    expect(readFileSync(exportedFile).includes(Buffer.from(ana.person.id))).toBe(false);
  });

  it("re-deletes Ana with the list read from the database before the restore", async () => {
    await restore();
    // The restore brought her back: account, profile, Pessoal and both memberships.
    expect(await anaRows()).toEqual({ users: 1, profiles: 1, memberships: 2, personal: 1 });

    const report = await runRedelete(currentList, backupTakenAt, ownerUrl);

    expect(report.redeleted).toBe(1);
    expect(await anaRows()).toEqual({ users: 0, profiles: 0, memberships: 0, personal: 0 });
    expect(await sharedTotals(admin, casa.organizerId)).toEqual(totalsBefore);
  }, 120_000);

  it("re-deletes Ana with the encrypted file exported by a newer backup", async () => {
    await restore();
    expect(await anaRows()).toMatchObject({ users: 1, profiles: 1 });

    process.env.BACKUP_PASSPHRASE = PASSPHRASE;
    let entries: DeletionLogEntry[];
    try {
      entries = parseDeletionList(readDeletionFile(exportedFile));
    } finally {
      delete process.env.BACKUP_PASSPHRASE;
    }
    const report = await runRedelete(entries, backupTakenAt, ownerUrl);

    expect(report.redeleted).toBe(1);
    expect(await anaRows()).toEqual({ users: 0, profiles: 0, memberships: 0, personal: 0 });
    expect(await sharedTotals(admin, casa.organizerId)).toEqual(totalsBefore);
  }, 120_000);

  it("skips who was deleted before the backup and is idempotent on a second run", async () => {
    const before = await runRedelete(currentList, new Date(Date.now() + 60_000), ownerUrl);
    expect(before).toEqual({ redeleted: 0, absent: 0, beforeBackup: currentList.length });
    const again = await runRedelete(currentList, backupTakenAt, ownerUrl);
    expect(again.redeleted).toBe(0);
  });
});
