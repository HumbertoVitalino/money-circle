# Instruções de Teste — U2 Categorias (`u2-categories`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 6, 8, 10, 12 e 13.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1, sem mudança: Vitest, Supabase local no Docker e Playwright.

## Framework e configuração

Os mesmos da U1: `vitest.config.ts` (projetos `unit` e `integration`), `playwright.config.ts`, `supabase/config.jsonc`. Nenhuma configuração nova.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar: `npm run db:start`. Isso também gera o `.env.local` de teste.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (domínio, casos de uso, Ledger e eventos) | `npx vitest run --project unit src/categories src/ledger/application/category-usage.test.ts src/platform/events` |
| Servidor e telas | `npx vitest run --project unit src/app/_server/quick-record-categories.test.ts "src/app/(app)/perfil/categorias" "src/app/(app)/inicio/HomeScreen.test.tsx" src/ui-kit/QuickAdd` |
| Integração (RLS, limpeza, repositórios, contagem) | `npx vitest run --project integration tests/integration/u2` |
| Ponta a ponta | `npx playwright test e2e/u2` |

**Antes do primeiro teste:** `npx vitest run --project unit src/categories src/ledger` prova que o executor está pronto.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado.
- Volume: cerca de 55 testes (22 de unidade, 12 de componentes e telas, 17 de integração e 4 de ponta a ponta).

## Simulações

- Casos de uso: portas e repositórios falsos em memória.
- Servidor: a contagem de uso é substituída para simular falha e demora, com o relógio falso do Vitest.
- Telas: dados por propriedades; só as ações do servidor são simuladas.
- Integração e ponta a ponta: Supabase local real.

## Dados de teste

- O `globalSetup` reaplica as migrações do zero.
- Cada arquivo cria as suas pessoas com emails únicos.
- O teste de plano insere 10.000 lançamentos de uma pessoa e roda `VACUUM ANALYZE` antes do `EXPLAIN`.
- Nenhum dado real; nada fala com homologação ou produção.
