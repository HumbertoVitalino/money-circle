# Instruções de testes — U6 (caixinhas)

## Configuração

- **Unidade e componentes:** Vitest (projeto `unit` de `vitest.config.ts`), com jsdom e Testing Library para os componentes e os dublês em memória de `src/testing/in-memory.ts`.
- **Integração:** Vitest (projeto `integration`) contra o Supabase local (`npm run db:start`), com todas as migrações reaplicadas do zero.
- **Ponta a ponta:** Playwright, com Chromium emulando Pixel 7, em `pt-BR` e com o axe, contra `next build` e `next start` na porta 3000.

## Como rodar os testes desta unidade

Todos a partir da raiz do repositório:

```bash
npx vitest run --project unit src/savings "src/personal-balance/domain/month-balance.test.ts" "src/personal-balance/application/personal-balance-port.test.ts" "src/app/(app)/investimentos" "src/app/(app)/painel/savings-block.test.tsx" src/ui-kit/StartingWealthForm src/platform/events
```

```bash
npx vitest run --project integration tests/integration/u6-savings
```

```bash
npx playwright test e2e/u6-savings
```

O primeiro comando já roda antes do Step 1, sobre o projeto como está, e serve para conferir o executor (Step 2).

## Cobertura esperada

- **Piso:** 80% de cobertura de linhas no projeto inteiro (`vitest.config.ts`). Build and Test confere esse piso na suíte completa (`npx vitest run --coverage`); um comando só desta unidade não julga o piso.
- **Meta da unidade:** cada componente de `src/savings/` com de 5 a 8 testes (estratégia Standard), e cada função do banco com os casos de `functional-spec.md`.

## Dublês e dados

- **Unidade:** usar `createInMemoryServices()` de `src/testing/in-memory.ts`, que ganha as caixinhas no Step 10. Nada de mock do banco.
- **Integração:** usar os ajudantes de `tests/integration/support/`, que criam pessoas, organizadores e o patrimônio. O volume de referência de U6 (20 caixinhas, 36 meses e 30 movimentos por mês, mais as pessoas de fundo) é montado só por `plans.test.ts` e `performance.test.ts`.
- **Ponta a ponta:** criar as pessoas pelos ajudantes de `e2e/support/`, como nos testes de U4 e U5.
- **Dinheiro:** sempre em centavos inteiros nos dados de teste. Os exemplos das histórias são usados exatamente: R$ 3.000,00, R$ 1.000,00, R$ 400,00, R$ 600,00, R$ 650,00 e R$ 12.680,00.
