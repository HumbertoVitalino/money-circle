# Instruções de build — Pacote de usabilidade (valor rápido)

Este trabalho não traz dependência nova, variável de ambiente nova, migração nem função SQL (NFR3). O build é o de sempre do projeto.

## Pré-requisitos

- Node e npm na versão do projeto (`package.json`), com as dependências instaladas: `npm ci`.
- Docker rodando com o Supabase local: `npm run db:start`. A integração e os testes ponta a ponta usam esse banco.
- `.env.local` gerado como de costume (`scripts/local-env.mjs`). Este trabalho não pede nada novo nele.
- A porta 3000 livre. O Playwright (`playwright.config.ts`) reaproveita um servidor que já esteja nela (`reuseExistingServer` fora do CI). Um `next start` antigo faria os e2e testarem um build velho.

## Build

Todos os comandos rodam a partir da raiz do repositório:

```bash
npm run build
```

`next build` compila e empacota o app. O Playwright o chama sozinho (`npm run build && npm run start`) quando a porta 3000 está livre.

## Verificação do build

```bash
npx tsc --noEmit
npx eslint . --max-warnings=0
npx prettier --check .
```

Tipos, lint e formatação são as três primeiras etapas de `npm run verify` e do CI.

`prettier --check .` também olha arquivos não rastreados da árvore de trabalho. Hoje ele aponta `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`: são arquivos seus, da revisão de usabilidade, que não entram no pull request.

## Suíte completa

```bash
npm run verify
```

A ordem é: tipos, lint, formatação, unidade e integração com a cobertura de 80% (`npx vitest run --coverage`), ponta a ponta (`npx playwright test`) e Lighthouse do painel e da fatura (`node scripts/lighthouse-dashboard.mjs`).

## Problemas comuns

- **Os e2e testam código velho.** Pare o servidor que estiver na porta 3000 antes de rodar.
- **A integração falha ao conectar.** Confira se o Supabase local está de pé (`docker ps` deve listar `supabase_db_money-circle`).
- **A formatação falha só em `.ux-review/`.** São arquivos não rastreados, fora deste trabalho. O CI não os vê.
