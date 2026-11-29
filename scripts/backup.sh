#!/usr/bin/env bash
# Weekly backup of produção (NFR12.1, security-design §7). Run on YOUR machine, never in CI:
# the file must stay in Brazil, on a disk of yours.
#
# It dumps the `app` and `auth` schemas (schema and data; `private` is disposable) through the
# pooler in session mode (IPv4), encrypts the dump with the backup passphrase and keeps the 4
# most recent copies. Restore: docs/operacao/backup.md.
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
KEEP=4

command -v openssl >/dev/null || { echo "openssl não encontrado" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "Despejando os esquemas app e auth (estrutura)…"
npx supabase db dump --remote="$BACKUP_DB_URL" --schema app,auth --file "$work/schema.sql"
echo "Despejando os esquemas app e auth (dados)…"
npx supabase db dump --remote="$BACKUP_DB_URL" --schema app,auth --data-only --use-copy --file "$work/data.sql"

tar -C "$work" -czf "$work/backup.tar.gz" schema.sql data.sql
target="$BACKUP_DIR/orcabeto-producao-$stamp.tar.gz.enc"
openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt \
  -in "$work/backup.tar.gz" -out "$target" -pass env:BACKUP_PASSPHRASE
echo "Backup criptografado: $target"

# Keep only the 4 most recent copies.
ls -1t "$BACKUP_DIR"/orcabeto-producao-*.tar.gz.enc 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  echo "Apagando cópia antiga: $old"
  rm -f -- "$old"
done
