# Instruções de build: onboarding guiado

Trabalho sem unidades (escopo express), na branch `feature/guided-onboarding`. Todos os comandos rodam da raiz do repositório.

## Pré-requisitos

- **Node 24** e **npm**. Nenhuma dependência nova: `npm ci` instala o que já está em `package-lock.json`.
- **Docker** rodando, para o Supabase local.
- **Supabase local de pé:** `npm run db:start`. O comando gera `.env.local` com as variáveis locais, por `scripts/local-env.mjs`.
- **Navegador do Playwright:** `npx playwright install chromium`, se ainda não estiver instalado.

Nenhuma variável de ambiente nova. A migração nova, `supabase/migrations/20261220182135_onboarding_first_steps.sql`, é aplicada pelo `supabase start` ou pelo `npm run db:reset`.

## Build

```bash
npm ci
npx tsc --noEmit
npx eslint . --max-warnings=0
npx prettier --check .
npm run build
```

`npm run build` é o `next build`. O Playwright também o roda, pelo `webServer` de `playwright.config.ts`, antes do `next start`.

## Verificação do build

- `npx tsc --noEmit`, o ESLint e o Prettier terminam com código 0.
- `npm run build` termina com código 0 e lista as rotas novas: `/boas-vindas`, `/boas-vindas/organizador/[id]` e `/convite`.
- Com `npm run start`, `/api/saude` responde 200.

## Tudo de uma vez

```bash
npm run verify
```

Roda, em ordem e parando na primeira falha: tipos, lint, formatação, unidade e integração com cobertura (piso de 80% de linhas), ponta a ponta, orçamento de fontes e Lighthouse. Leva cerca de 50 minutos nesta máquina.

## Problemas comuns

- **`/api/saude` responde 503 e o Playwright esgota os 300 s de espera do servidor.** A senha do papel `app_server` no banco local não bate com a `DATABASE_URL`. Rode `npm run db:reset`, que refaz o banco local e o `.env.local`.
- **Coluna ou função não encontrada nos testes de integração.** O banco local está sem a migração nova: rode `npm run db:reset`.
- **Formatação falhando em arquivos que você não mudou.** Confira o fim de linha (o `.gitattributes` força LF).
