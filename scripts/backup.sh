#!/usr/bin/env bash
# Weekly backup of produção (NFR12.1, security-design §7). Run on YOUR machine, never in CI:
# the file must stay in Brazil, on a disk of yours.
#
# It dumps the `app` and `auth` schemas (schema and data; `private` is disposable) through the
# pooler in session mode (IPv4) and encrypts the dump with the backup passphrase. U7 (NFR12.2,
# NFR12.3, security-design §8 and §11): it also exports the deletion list
# (`app.account_deletion_log`, only identifier and date) to `exclusoes-<data>.csv.enc`, encrypted
# the same way, and deletes by date every copy older than 35 days, the exported lists and the
# copies taken before merges included. Restore: docs/operacao/backup.md.
#
# Environment (never written to the repository):
#   BACKUP_DB_URL      postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres?sslmode=require
#                      (database owner, pooler in SESSION mode)
#   BACKUP_PASSPHRASE  encryption passphrase, kept in your password manager
#   BACKUP_DIR         folder on a disk of yours in Brazil, OUTSIDE the repository
set -euo pipefail

: "${BACKUP_DB_URL:?Defina BACKUP_DB_URL (pooler em modo de sessão, dono do banco)}"
: "${BACKUP_PASSPHRASE:?Defina BACKUP_PASSPHRASE (senha do backup)}"
BACKUP_DIR="${BACKUP_DIR:?Defina BACKUP_DIR (pasta num disco seu, fora do repositório)}"
RETENTION_DAYS=35

command -v openssl >/dev/null || { echo "openssl não encontrado" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

encrypt() {
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -out "$1" -pass env:BACKUP_PASSPHRASE
}

echo "Despejando os esquemas app e auth (estrutura)…"
npx supabase db dump --remote="$BACKUP_DB_URL" --schema app,auth --file "$work/schema.sql"
echo "Despejando os esquemas app e auth (dados)…"
npx supabase db dump --remote="$BACKUP_DB_URL" --schema app,auth --data-only --use-copy --file "$work/data.sql"

tar -C "$work" -czf "$work/backup.tar.gz" schema.sql data.sql
target="$BACKUP_DIR/orcabeto-producao-$stamp.tar.gz.enc"
encrypt "$target" < "$work/backup.tar.gz"
echo "Backup criptografado: $target"

# U7 (security-design §11): the deletion list goes with every backup, straight into openssl;
# the plain CSV never touches the disk.
deletions="$BACKUP_DIR/exclusoes-$stamp.csv.enc"
npm run --silent ops:redelete -- --export | encrypt "$deletions"
echo "Lista de exclusões criptografada: $deletions"

# Retention by date (NFR12.2): nothing older than 35 days stays, whatever made it.
find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name 'orcabeto-producao-*.tar.gz.enc' -o -name 'exclusoes-*.csv.enc' \) \
  -mtime +"$((RETENTION_DAYS - 1))" -print -delete | while read -r old; do
  echo "Apagada por ter mais de $RETENTION_DAYS dias: $old"
done
