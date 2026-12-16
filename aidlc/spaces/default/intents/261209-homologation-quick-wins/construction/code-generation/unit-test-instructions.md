# Instruções dos testes desta entrega

## Ambiente

- Vitest (projeto `unit`, com jsdom para os componentes) e Testing Library, configurados em `vitest.config.ts`. Não há configuração nova.
- Playwright (Chromium emulando Pixel 7, `pt-BR`, com axe), configurado em `playwright.config.ts`, contra `next build` e `next start`, com o Supabase local já de pé (`npm run db:start`). O `e2e/quick-wins/` entra no conjunto que já existe, sem configuração nova.

## Como rodar só os testes desta entrega

Testes de unidade e de componente (a partir da raiz do repositório):

```bash
npx vitest run --project unit src/ui-kit/tokens.test.ts src/ui-kit/ViewportFit/ViewportFit.test.tsx src/monthly-overview/domain/month-window.test.ts src/ui-kit/MonthNav/MonthNav.test.tsx src/ui-kit/QuickAdd/QuickAdd.test.tsx src/ui-kit/AmountField/AmountField.test.tsx src/ledger/domain/installment-rules.test.ts src/app/_server/overview-use-cases.test.ts src/app/(app)/inicio/HomeScreen.test.tsx src/app/(app)/resumo/SummaryScreen.test.tsx
```

Ponta a ponta desta entrega, incluindo as especificações existentes que ela atualiza:

```bash
npx playwright test e2e/quick-wins e2e/u5/summary.spec.ts e2e/u5/a11y-keyboard.spec.ts
```

## Cobertura esperada

- O piso do projeto é de 80% de cobertura de linhas (`vitest.config.ts`). Ele é medido pelo Build and Test sobre a suíte inteira (`npm run test:coverage` dentro de `npm run verify`), e nunca é reduzido.
- Cada requisito (FR1 a FR4, NFR1 a NFR5) tem pelo menos um teste. Cada componente tocado tem pelo menos um teste do caminho feliz.

## Dublês

- O servidor usa os dublês em memória de `src/testing/in-memory.ts` (Ledger, Organizers, Categories), como os testes existentes de `use-cases`.
- O `visualViewport` é simulado no jsdom com um objeto que dispara `resize`, e `scrollIntoView` com `vi.fn()`.
- A data de hoje é fixada com `now` injetado no servidor e com `vi.setSystemTime` nos componentes.

## Dados de teste

- Os testes de ponta a ponta criam a própria pessoa e o próprio organizador, com os ajudantes de `e2e/support/` (`ledger.ts`, `overview.ts`), e calculam os meses a partir de hoje (`monthFromNow`). Nenhum dado fixo depende da data.
