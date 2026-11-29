# Backup e restauração

Backup manual semanal da produção, guardado fora do Supabase, num disco seu no Brasil, criptografado (NFR12.1). O backup nunca roda no CI: o arquivo iria para fora do Brasil, nos artefatos do GitHub.

## Fazer o backup (toda semana e antes de um merge com migração em `main`)

Pré-requisitos: Docker ligado (a CLI do Supabase usa o `pg_dump` dela), `openssl` e `npm ci` feito.

```bash
export BACKUP_DB_URL='postgresql://postgres.<ref>:<senha-do-dono>@<host-do-pooler>:5432/postgres?sslmode=require'
export BACKUP_PASSPHRASE='<senha do backup, do gerenciador de senhas>'
export BACKUP_DIR='/caminho/no/seu/disco/backups-orcabeto'
bash scripts/backup.sh
```

- A URL usa o **pooler em modo de sessão** (porta 5432 do pooler), que aceita IPv4.
- O despejo traz os esquemas `app` e `auth` (contas e resumos das senhas), estrutura e dados. O esquema `private` fica de fora: é descartável.
- O arquivo `orcabeto-producao-<data>.tar.gz.enc` é criptografado com AES-256 e a senha do backup. Ficam as 4 cópias mais recentes.
- Não guarde `BACKUP_DB_URL` nem `BACKUP_PASSPHRASE` em arquivo: digite-os no terminal ou leia do gerenciador de senhas.

## Restaurar num Supabase local (teste de restauração, antes do B7)

1. Ligue o Docker e suba um Supabase local limpo: `npx supabase stop --no-backup` e `npm run db:start`.
2. Descriptografe e abra o arquivo:

   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in orcabeto-producao-<data>.tar.gz.enc -out backup.tar.gz -pass env:BACKUP_PASSPHRASE
   tar -xzf backup.tar.gz   # schema.sql e data.sql
   ```

3. O banco local já tem os esquemas pelas migrações. Carregue só os dados, como dono do banco local:

   ```bash
   psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 \
     -c 'truncate auth.users cascade' -f data.sql
   ```

   Se precisar recriar a estrutura (banco sem as migrações), aplique `schema.sql` antes de `data.sql`.

4. Confira: as contagens de `app.user_profile`, `app.organizer` e `app.transaction` batem com as da produção, e uma conta de teste consegue entrar.
5. Apague `backup.tar.gz`, `schema.sql` e `data.sql` depois do teste.

## Restaurar em produção (dados perdidos ou corrompidos)

1. Avise que a aplicação ficará indisponível e volte o código para a publicação boa, se for o caso (`volta-atras.md`).
2. Faça um backup do estado atual antes de qualquer mudança (mesmo comando acima, outra pasta).
3. Siga os passos 2 e 3 acima apontando o `psql` para a URL do pooler em modo de sessão da produção.
4. Confira `/api/saude`, entre com a sua conta e confira as contagens.
