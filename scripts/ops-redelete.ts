// `npm run ops:redelete` (security-design §11, NFR12.3). Run on YOUR machine, never in CI.
//
//   npm run ops:redelete -- --export > lista.csv            (lists the deletion log as CSV)
//   npm run ops:redelete -- <lista.csv|lista.csv.enc> --backup-at <ISO date of the backup>
//
// After restoring a backup, deletes again every account in the list deleted after the backup
// date, through the same delete-account use case of the app (redelete-accounts): for each
// person it checks she exists, writes a temporary session for her as the database owner and runs
// the deletion in her person transaction. A `.enc` file is decrypted in memory with openssl and
// BACKUP_PASSPHRASE; nothing decrypted is written to disk. The output has only counts.
//
// Environment (never written to the repository):
//   DATABASE_URL       the app_server connection of the restored database (as the app uses)
//   BACKUP_DB_URL      the database owner connection (pooler in session mode), as in backup.sh
//   BACKUP_PASSPHRASE  only to read a `.enc` file
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { DELETE_CONFIRMATION } from "@/account/domain/account-deletion";
import {
  type DeletionLogEntry,
  type RedeleteReport,
  redeleteAccounts,
} from "@/account/application/redelete-accounts";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The CSV of the deletion log: header `person_id,deleted_at`, one person per line. */
export function formatDeletionList(entries: readonly DeletionLogEntry[]): string {
  const lines = entries.map((entry) => `${entry.personId},${entry.deletedAt.toISOString()}`);
  return ["person_id,deleted_at", ...lines].join("\n") + "\n";
}

/** Reads the CSV back; any malformed line stops the run (it never skips a person silently). */
export function parseDeletionList(text: string): DeletionLogEntry[] {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines[0]?.trim() !== "person_id,deleted_at") {
    throw new Error("Lista inválida: o cabeçalho deve ser person_id,deleted_at");
  }
  return lines.slice(1).map((line, index) => {
    const [personId = "", deletedAt = "", extra] = line.split(",").map((part) => part.trim());
    const date = new Date(deletedAt);
    if (extra !== undefined || !UUID.test(personId) || Number.isNaN(date.getTime())) {
      throw new Error(`Lista inválida na linha ${index + 2}`);
    }
    return { personId, deletedAt: date };
  });
}

/** Decrypts a file written by backup.sh (`openssl enc -aes-256-cbc -pbkdf2`), in memory. */
export function readDeletionFile(path: string): string {
  if (!path.endsWith(".enc")) return readFileSync(path, "utf8");
  if (!process.env.BACKUP_PASSPHRASE) throw new Error("Defina BACKUP_PASSPHRASE para ler o .enc");
  const result = spawnSync(
    "openssl",
    [
      "enc",
      "-d",
      "-aes-256-cbc",
      "-pbkdf2",
      "-iter",
      "600000",
      "-in",
      path,
      "-pass",
      "env:BACKUP_PASSPHRASE",
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.status !== 0)
    throw new Error("Não foi possível decifrar o arquivo (senha ou arquivo errado)");
  return result.stdout;
}

/** The current deletion log, read as the database owner. */
export async function exportDeletionLog(ownerUrl: string): Promise<DeletionLogEntry[]> {
  const owner = postgres(ownerUrl, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const rows = await owner<{ person_id: string; deleted_at: Date }[]>`
      select person_id::text as person_id, deleted_at
      from app.account_deletion_log order by deleted_at, person_id`;
    return rows.map((row) => ({ personId: row.person_id, deletedAt: new Date(row.deleted_at) }));
  } finally {
    await owner.end({ timeout: 5 });
  }
}

/** Runs redelete-accounts against the restored database with the app's own deletion. */
export async function runRedelete(
  entries: readonly DeletionLogEntry[],
  backupTakenAt: Date,
  ownerUrl: string,
): Promise<RedeleteReport> {
  const owner = postgres(ownerUrl, { max: 1, prepare: false, onnotice: () => {} });
  try {
    return await redeleteAccounts(entries, backupTakenAt, {
      personExists: async (personId) =>
        (await owner`select 1 from auth.users where id = ${personId}`).length > 0,
      openTemporarySession: async (personId) => {
        const sessionId = randomUUID();
        // Removed with the person: auth.sessions cascades from auth.users.
        await owner`insert into auth.sessions (id, user_id, created_at, updated_at, aal)
                    values (${sessionId}, ${personId}, now(), now(), 'aal1')`;
        return { personId, sessionId };
      },
      deleteWithSession: (session) =>
        deleteAccountFor(session, { confirmation: DELETE_CONFIRMATION }),
    });
  } finally {
    await owner.end({ timeout: 5 });
  }
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Defina ${name}`);
  return value;
}

async function main(argv: string[]): Promise<void> {
  if (argv[0] === "--export") {
    process.stdout.write(formatDeletionList(await exportDeletionLog(required("BACKUP_DB_URL"))));
    return;
  }
  const file = argv[0];
  const at = argv[argv.indexOf("--backup-at") + 1];
  const backupTakenAt = at ? new Date(at) : new Date(Number.NaN);
  if (!file || !argv.includes("--backup-at") || Number.isNaN(backupTakenAt.getTime())) {
    throw new Error(
      "Uso: npm run ops:redelete -- <lista.csv|lista.csv.enc> --backup-at <data ISO>",
    );
  }
  required("DATABASE_URL");
  const entries = parseDeletionList(readDeletionFile(file));
  const report = await runRedelete(entries, backupTakenAt, required("BACKUP_DB_URL"));
  console.log(
    `Reexcluídas: ${report.redeleted}. Já ausentes: ${report.absent}. Excluídas antes do backup: ${report.beforeBackup}.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2))
    .catch((error: unknown) => {
      // Only the message: the list's identifiers never go to the terminal.
      console.error(error instanceof Error ? error.message : "Falha inesperada");
      process.exitCode = 1;
    })
    .finally(() => closeDatabase());
}
