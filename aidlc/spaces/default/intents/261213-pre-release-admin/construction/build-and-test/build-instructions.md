# Instruções de build: ajustes antes da primeira subida e painel administrativo

Esta entrega não acrescenta dependência nem variável de ambiente. Ela traz uma migração nova (`supabase/migrations/20261213120000_admin_insights.sql`), que o Supabase local aplica no `db:start` e no `db:reset`, e que o `deliver.yml` aplica nos ambientes.

## Pré-requisitos

- Node na versão do `package.json` e o npm. O gerenciador de pacotes do projeto é o npm.
- Docker, para o Supabase local, que a integração e a ponta a ponta usam.
- Supabase CLI: `npx supabase`.

## Instalação e ambiente

```bash
npm ci
npm run db:start      # sobe o Supabase local e gera o .env.local (scripts/local-env.mjs)
npm run db:reset      # reaplica todas as migrações do zero, inclusive a nova
```

O `.env.local` é gerado. Não copie segredos de homologação nem de produção para ele.

## Build

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # eslint . --max-warnings=0
npm run format:check  # prettier --check .
npm run build         # next build
```

## Como conferir o build

O `next build` termina sem erro e lista a rota nova `ƒ /admin`, que é dinâmica porque lê a sessão.

Depois de `npm run start`:

- `/admin` sem sessão leva a "Entrar";
- `/admin` com uma conta comum responde 404;
- `/admin` com uma conta cadastrada em `private.admin` (SQL de `docs/operacao/admin.md`, como dono do banco local) mostra "Funil", "Uso", "Saúde técnica" e "Série";
- `/cartoes` e `/investimentos` sem sessão levam a "Entrar".

No banco local, `select jobname, schedule from cron.job where jobname = 'record_daily_metrics';` devolve `0 6 * * *`.

## Problemas comuns

- **`format:check` acusa `.ux-review/*.spec.ts`:** são arquivos seus, fora do git. O CI não os vê.
- **A integração para com erro de memória:** feche servidores `next dev` e `next start` que estejam abertos e rode `npm run test:coverage` sozinho. Se a interrupção pegou a reaplicação das migrações no meio, rode `npm run db:reset` antes.
- **`/admin` dá 404 para a sua conta local:** a conta não está em `private.admin`. Cadastre-a com o SQL de `docs/operacao/admin.md`.
