# Instruções de testes — U7 (VR/VA e textos legais)

## Configuração

- **Unidade e componentes:** Vitest (projeto `unit` de `vitest.config.ts`), com jsdom e Testing Library para os componentes e os dublês em memória de `src/testing/in-memory.ts`.
- **Integração:** Vitest (projeto `integration`) contra o Supabase local (`npm run db:start`), com todas as migrações reaplicadas do zero.
- **Ponta a ponta:** Playwright, com Chromium emulando Pixel 7, em `pt-BR` e com o axe, contra `next build` e `next start` na porta 3000.

## Como rodar os testes desta unidade

Todos a partir da raiz do repositório:

```bash
npx vitest run --project unit src/benefits src/ledger src/personal-balance/domain src/account/legal src/proxy.test.ts "src/app/(app)/vr-va" "src/app/(app)/ledger-handlers.test.ts" "src/app/(app)/painel/benefits-block.test.tsx" src/ui-kit/PaidWithField src/ui-kit/TransactionRow src/platform/events scripts/seed-dashboard-reference.test.mjs
```

```bash
npx vitest run --project integration tests/integration/u7-benefits tests/integration/u1/rls.test.ts
```

```bash
npx playwright test e2e/u7-benefits
```

O primeiro comando já roda antes do Step 1, sobre o projeto como está, e serve para conferir o executor (Step 2). Os caminhos que ainda não existem são ignorados pelo Vitest até serem criados.

## Cobertura esperada

- **Piso:** 80% de cobertura de linhas no projeto inteiro (`vitest.config.ts`). Build and Test confere esse piso na suíte completa (`npx vitest run --coverage`). Um comando só desta unidade não julga o piso.
- **Meta da unidade:**
  - cada componente de `src/benefits/` com de 5 a 8 testes (estratégia Standard);
  - o gatilho e cada função do banco com os casos de `functional-spec.md` e de `security-design.md`.

## Dublês e dados

- **Unidade:** usar `createInMemoryServices()` de `src/testing/in-memory.ts`, que ganha os benefícios no Step 10. Nada de mock do banco.
- **Integração:** usar os ajudantes de `tests/integration/support/`, que criam pessoas, organizadores e memberships.
  - O volume de referência de U7 é montado só por `plans.test.ts` e `performance.test.ts`: dois benefícios, 36 meses, 40 gastos por mês em três organizadores, 24 recargas por benefício e 200 pessoas de fundo.
  - O teste de concorrência abre duas conexões próprias e as fecha no fim.
- **Ponta a ponta:** criar as pessoas pelos ajudantes de `e2e/support/`, como nos testes de U5 e U6.
- **Dinheiro:** sempre em centavos inteiros nos dados de teste. Os exemplos das histórias são usados exatamente: R$ 60,00 e R$ 90,00.
