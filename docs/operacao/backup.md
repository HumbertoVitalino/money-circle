# Backup e restauração

Backup manual semanal da produção, guardado fora do Supabase, num disco seu no Brasil, criptografado (NFR12.1). O backup nunca roda no CI: o arquivo iria para fora do Brasil, nos artefatos do GitHub.

Com o backup semanal, a perda máxima aceita é de 7 dias (RPO), e a volta deve acontecer em até 4 horas (RTO). Essas metas foram escolhidas na intenção 261206, Incident Response, Q1, e estão em `incidentes.md`.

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
- O arquivo `orcabeto-producao-<data>.tar.gz.enc` é criptografado com AES-256 e a senha do backup.
- **Lista de exclusões (U7, NFR12.3):** junto com cada backup, o roteiro exporta `app.account_deletion_log` (só o identificador da pessoa e a data) para `exclusoes-<data>.csv.enc`, criptografado do mesmo jeito. O CSV aberto nunca toca o disco: sai de `npm run ops:redelete -- --export` direto para o `openssl`.
- **Retenção por data (U7, NFR12.2):** o roteiro apaga, na pasta do backup, toda cópia e toda lista de exclusões com mais de 35 dias, inclusive as feitas antes de merges. Não guarde cópias fora dessa pasta: elas escapariam da retenção.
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
     -c 'truncate auth.users, app.account_deletion_log, app.recovery_link_use cascade' -f data.sql
   ```

   As duas tabelas da U7 entram no `truncate` porque não dependem de `auth.users`. Se precisar recriar a estrutura (banco sem as migrações), aplique `schema.sql` antes de `data.sql`.

   O `cascade` também esvazia `private.admin`, que referencia `app.user_profile`. Como o esquema `private` não entra no backup, o administrador não volta com a restauração: depois dela, cadastre-o de novo pelo SQL de "Cadastrar o administrador" em `admin.md`.

4. **Reexclua quem se excluiu depois do backup (U7, NFR12.3):** veja "Depois de restaurar" abaixo, com o banco local no lugar da produção.
5. Confira: as contagens de `app.user_profile`, `app.organizer` e `app.transaction` batem com as da produção, e uma conta de teste consegue entrar.
6. Apague `backup.tar.gz`, `schema.sql` e `data.sql` depois do teste.

O teste automático `tests/integration/u7/restore.test.ts` faz este caminho no Supabase local: backup, exclusão de uma pessoa, restauração e `ops:redelete`, com a lista do banco atual e com o arquivo exportado.

## Backup da homologação

Antes de um pull request para `develop` com uma migração que apaga dados (a primeira é a da renda do perfil, na intenção 261206, que descarta as rendas por participação, as entradas e os consentimentos), faça uma cópia da homologação com o mesmo roteiro. A caixa do modelo de pull request lembra disso.

1. Use outra pasta, só da homologação, para que as cópias e as listas de exclusões dos dois ambientes não se misturem:

   ```bash
   export BACKUP_DB_URL='postgresql://postgres.<ref-da-homologação>:<senha-do-dono>@<host-do-pooler>:5432/postgres?sslmode=require'
   export BACKUP_PASSPHRASE='<senha do backup>'
   export BACKUP_DIR='/caminho/no/seu/disco/backups-orcabeto-homologacao'
   bash scripts/backup.sh
   ```

2. O roteiro grava o arquivo com o nome da produção. Renomeie-o para `orcabeto-homologacao-<data>.tar.gz.enc`, com a mesma data, para nunca confundi-lo com uma cópia da produção.
3. A retenção de 35 dias do roteiro só reconhece o nome `orcabeto-producao-*`: apague à mão a cópia renomeada quando a migração estiver publicada e conferida em homologação, e no máximo em 35 dias.

**Consultar a cópia num Supabase local.** O despejo leva a estrutura e os dados, mas não o histórico de migrações. Por isso a cópia não serve para aplicar migrações por cima; ela serve para consultar os dados como estavam:

1. Num diretório à parte, com o código do último commit antes da migração que apagou os dados (por exemplo `git worktree add ../orcabeto-consulta <commit>`), suba um Supabase local limpo: `npx supabase stop --no-backup` e `npm run db:start`. Assim a estrutura local é a mesma da cópia.
2. Descriptografe, abra e carregue só os dados, como nos passos 2 e 3 de "Restaurar num Supabase local" acima, trocando o nome do arquivo por `orcabeto-homologacao-<data>.tar.gz.enc`.
3. Consulte pelo `psql` local. Ao terminar, apague `backup.tar.gz`, `schema.sql` e `data.sql`, pare o Supabase local e remova o diretório à parte.

## Restaurar em produção (dados perdidos ou corrompidos)

1. Avise que a aplicação ficará indisponível e volte o código para a publicação boa, se for o caso (`volta-atras.md`).
2. Faça um backup do estado atual antes de qualquer mudança (mesmo comando acima, outra pasta).
3. **Antes de restaurar (U7):** guarde a lista de exclusões do banco atual, criptografada:

   ```bash
   npm run --silent ops:redelete -- --export \
     | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -out exclusoes-atual.csv.enc -pass env:BACKUP_PASSPHRASE
   ```

   Se o banco não puder ser lido, use o `exclusoes-<data>.csv.enc` mais novo da pasta do backup. Quem se excluiu depois dele volta com a restauração e precisa ser excluído à mão pelo mesmo caminho (risco residual aceito em `security-requirements.md`).

4. Siga os passos 2 e 3 de "Restaurar num Supabase local" apontando o `psql` para a URL do pooler em modo de sessão da produção.
5. **Depois de restaurar:** reexclua as contas da lista excluídas depois da data do backup restaurado (veja abaixo).
6. Confira `/api/saude`, entre com a sua conta e confira as contagens.
7. Cadastre de novo o administrador de produção pelo SQL de `admin.md` e confira o `/admin`: a restauração esvaziou `private.admin`.

## Depois de restaurar: `ops:redelete` (U7, NFR12.3)

Uma restauração traz de volta quem excluiu a conta depois daquele backup. O script reexclui essas pessoas pelo mesmo caso de uso da aplicação (as mesmas reações e a mesma função de exclusão; não existe um segundo caminho):

```bash
export DATABASE_URL='<a do app_server do banco restaurado, modo de transação>'
export BACKUP_DB_URL='<a do dono do banco restaurado, pooler em modo de sessão>'
export BACKUP_PASSPHRASE='<senha do backup>'
npm run ops:redelete -- exclusoes-atual.csv.enc --backup-at 2026-12-07T09:00:00Z
```

- `--backup-at` é a data e hora (UTC) em que o backup restaurado foi feito, a do nome do arquivo `orcabeto-producao-<data>.tar.gz.enc`.
- Para cada pessoa da lista excluída depois dessa data, o script confere que ela existe no banco restaurado, grava como dono uma sessão temporária para ela e roda a exclusão na transação dela; a remoção leva a sessão temporária junto.
- A saída traz só contagens ("Reexcluídas", "Já ausentes", "Excluídas antes do backup"), nunca identificadores. O arquivo `.enc` é aberto só na memória.
- Uma falha para na primeira pessoa e diz quantas já foram reexcluídas. Rodar de novo é seguro: quem já foi reexcluído conta como ausente.
