# Instruções de Build — Orçabeto (U1 a U7)

**Entradas:**
- `construction/<unidade>/code-generation/code-summary.md` e `unit-test-instructions.md` das sete unidades.
- `construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md`.
- `package.json`, `scripts/verify.mjs`, `vitest.config.ts` e `playwright.config.ts` na raiz.

## Pré-requisitos

| Ferramenta | Versão usada nesta etapa | Para quê |
|---|---|---|
| Node.js | 24.16.0 (o `package.json` pede `>=24`) | Build, testes e scripts |
| npm | 11.13.0 | Gerenciador de pacotes do projeto |
| Docker | 29.5.3 | Sobe o Supabase local |
| Supabase CLI | 3.4.0 (via `npx supabase`) | Banco, Auth e capturador de emails locais |
| Git Bash ou um shell com `openssl` | — | `tests/integration/u7/restore.test.ts` chama o `openssl` do PATH. O PowerShell desta máquina não tem `openssl`; o Git Bash tem (`/mingw64/bin/openssl`), e o CI no Ubuntu também. |

O build de produção (`next build`) roda sem banco. Os testes de integração e de ponta a ponta precisam do Supabase local no ar.

## Variáveis de ambiente

- **Local:** o `.env.local` é gerado por `npm run db:start` (`scripts/local-env.mjs`), a partir da saída de `npx supabase status`. Ele traz as chaves locais de demonstração do Supabase e segredos de teste gerados na máquina. Nunca é commitado (`.gitignore`).
- **Nomes esperados**, listados em `.env.example` sem valores:
  - `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ORIGIN`;
  - `AUTH_ATTEMPT_HMAC_SECRET`, `SESSION_META_SECRET`, `HEALTH_CHECK_TOKEN`;
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM`;
  - `PRIVACY_CONTACT_EMAIL`.
- **Homologação e produção:** os valores ficam só na Vercel e nos ambientes do GitHub. O passo a passo está em `docs/operacao/segredos.md` e `docs/operacao/ambientes.md`.

## Passos

Todos rodam a partir da raiz do repositório.

1. **Instalar as dependências:**
   ```bash
   npm ci
   ```
2. **Subir o Supabase local e gerar o `.env.local`** (só para integração e ponta a ponta):
   ```bash
   npm run db:start
   ```
   Depois de mudar `supabase/config.jsonc`, rode `npx supabase stop` e `npm run db:start` de novo.
3. **Build de produção:**
   ```bash
   npm run build
   ```
   - Saída esperada: `next build` termina sem erro e grava o resultado em `.next/`.
   - O build reescreve `next-env.d.ts`; essa mudança não precisa ir para o commit.
4. **Verificação completa (as 7 etapas, na ordem):**
   ```bash
   npm run verify
   ```
   O `scripts/verify.mjs` roda, nesta ordem, e para na primeira falha com código de saída diferente de zero (NFR11.2, NFR11.3):

   | # | Etapa | Comando |
   |---|---|---|
   | 1 | Tipos | `npx tsc --noEmit` |
   | 2 | Lint | `npx eslint . --max-warnings=0` |
   | 3 | Formatação | `npx prettier --check .` |
   | 4 | Unidade e componentes | `npx vitest run --project unit` |
   | 5 | Integração (Supabase local) | `npx vitest run --project integration` |
   | 6 | Ponta a ponta (Playwright, Chromium) | `npx playwright test` |
   | 7 | Cobertura (suíte completa, piso de 80% de linhas) | `npx vitest run --coverage` |

   - A etapa 6 sobe o próprio servidor (`npm run build && npm run start`, em `playwright.config.ts`). Se já houver um servidor na porta 3000 fora do CI, ele é reaproveitado; encerre-o antes se ele servir uma versão antiga.
   - O resumo final lista cada etapa com OK ou FALHOU e o tempo.

## Artefatos do build

| Artefato | Onde |
|---|---|
| Aplicação Next.js compilada | `.next/` |
| Relatório de cobertura | `coverage/` (`coverage-summary.json` e o resumo em texto no terminal) |
| Relatório do Playwright | `playwright-report/` e `test-results/` (só em falha) |

Nenhum deles é commitado.

## Problemas conhecidos nesta máquina (Windows)

- **Quebras de linha:** o Git converte para CRLF no checkout (`core.autocrlf=true`), e o Prettier exige LF (`.prettierrc`, `endOfLine: "lf"`). Um `.gitattributes` com `* text=auto eol=lf` evitaria falhas da etapa de formatação depois de um checkout. Ele continua pendente desde a U1.
- **Memória:** na U6, o `npm run verify` inteiro parou por falta de memória quando o servidor do Playwright fazia o build. Nesta etapa a máquina rodou as 7 etapas inteiras; se acontecer de novo, rode as etapas em separado, com os comandos da tabela acima.
- **`openssl`:** sem ele no PATH, `tests/integration/u7/restore.test.ts` falha no `beforeAll`. Rode a integração pelo Git Bash.
