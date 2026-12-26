# Instruções de Build — Intenção 261206 (U1 a U7)

**Entradas:**
- `construction/<unidade>/code-generation/code-summary.md` e `unit-test-instructions.md` das sete unidades:
  - `u1-thin-slice`, `u2-personal-income`, `u3-expense-ownership`, `u4-personal-balance`, `u5-shared-cards`, `u6-savings` e `u7-benefits`.
- `package.json`, `scripts/verify.mjs`, `vitest.config.ts`, `playwright.config.ts` e `.github/workflows/ci.yml` na raiz.

Nenhuma unidade desta intenção trouxe ferramenta, dependência de build ou variável de ambiente nova (NFR5.7 de U7, e o mesmo nas outras unidades). Por isso, o build continua o da primeira entrega.

## Pré-requisitos

| Ferramenta | Versão | Para quê |
|---|---|---|
| Node.js | `>=24`, como pede o `package.json` | Build, testes e scripts |
| npm | o que vem com o Node | Gerenciador de pacotes do projeto |
| Docker | qualquer versão recente | Sobe o Supabase local |
| Supabase CLI | 3.4.0 (via `npx supabase`) | Banco, Auth e capturador de emails locais |
| Git Bash, ou outro shell com `openssl` | — | Alguns testes de integração chamam o `openssl` do PATH. O PowerShell desta máquina não tem `openssl`; o Git Bash e o Ubuntu do CI têm. |

O build de produção (`next build`) roda sem banco. Os testes de integração e de ponta a ponta precisam do Supabase local no ar.

## Variáveis de ambiente

- **Local:** `npm run db:start` gera o `.env.local` (pelo `scripts/local-env.mjs`) a partir de `npx supabase status`. O arquivo nunca é commitado.
- **Nomes esperados:** os de `.env.example`, sem valores. Esta intenção não acrescentou nenhum.
- **Homologação e produção:** os valores ficam só na Vercel e nos ambientes do GitHub. O passo a passo está em `docs/operacao/ambientes.md`.

## Passos

Todos rodam a partir da raiz do repositório, pelo Git Bash.

1. **Instalar as dependências:**
   ```bash
   npm ci
   ```
2. **Subir o Supabase local e gerar o `.env.local`** (só para integração e ponta a ponta):
   ```bash
   npm run db:start
   ```
   O `globalSetup` da integração roda `npx supabase db reset --no-seed`, que reaplica todas as migrações do zero, inclusive as sete desta intenção (`*_u1_income_profile.sql` a `*_u7_benefits.sql`).
3. **Build de produção:**
   ```bash
   npm run build
   ```
   - Saída esperada: `next build` termina sem erro e grava o resultado em `.next/`.
   - O build reescreve `next-env.d.ts`; essa mudança não vai para o commit.
4. **Verificação completa (6 etapas, na ordem):**
   ```bash
   npm run verify
   ```
   O `scripts/verify.mjs` roda as etapas nesta ordem e para na primeira falha, com código de saída diferente de zero:

   | # | Etapa | Comando |
   |---|---|---|
   | 1 | Tipos | `npx tsc --noEmit` |
   | 2 | Lint | `npx eslint . --max-warnings=0` |
   | 3 | Formatação | `npx prettier --check .` |
   | 4 | Unidade e integração, com cobertura (piso de 80% de linhas) | `npx vitest run --coverage` |
   | 5 | Ponta a ponta (Playwright, Chromium emulando Pixel 7) | `npx playwright test` |
   | 6 | Painel e fatura (Lighthouse, NFR1.40 e NFR1.52) | `node scripts/lighthouse-dashboard.mjs` |

   - Desde a U5 (PR #11), unidade e integração rodam juntas numa execução só, com cobertura, para o job caber nos 45 minutos do CI.
   - `npx vitest run --project unit` e `npx vitest run --project integration` continuam rodando cada parte sozinha.
   - A etapa 5 sobe o próprio servidor (`npm run build && npm run start`, em `playwright.config.ts`). Se já houver um servidor na porta 3000 fora do CI, o Playwright o reaproveita. Encerre-o antes se ele estiver servindo uma versão antiga.
5. **Conferir as migrações sobre dados existentes:** isso já faz parte da etapa 4, nos arquivos `tests/integration/u*-*/migration.test.ts`. Cada um volta o banco para a versão anterior, grava dados como a entrega anterior grava e aplica o resto.

## Artefatos do build

| Artefato | Onde |
|---|---|
| Aplicação Next.js compilada | `.next/` |
| Relatório de cobertura | `coverage/` (`coverage-summary.json` e o resumo em texto) |
| Relatório do Playwright | `playwright-report/` e `test-results/` (só em falha) |

Nenhum deles é commitado. No CI, o passo "Keep the reports of a failed run" guarda os relatórios quando uma execução falha.

## Problemas conhecidos nesta máquina (Windows)

- **Memória:** a máquina tem 15,7 GB e costuma ficar com menos de 2 GB livres. Com isso, a etapa 4 inteira, com cobertura, para por falta de memória (aconteceu na U6).
  - Aqui, rode `--project unit` e `--project integration` separados.
  - A suíte completa com cobertura roda no CI, que é a evidência do piso de 80%.
- **Servidor antigo na porta 3000:** um `next start` aberto antes reaproveitado pelo Playwright testaria o build anterior. Encerre-o antes de rodar a etapa 5 aqui.
- **`openssl`:** sem ele no PATH, os testes que o usam falham no `beforeAll`. Rode a integração pelo Git Bash.
