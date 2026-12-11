# Plano de geração de código: ajustes rápidos da homologação

## Summary

- Builds: a paleta "Grafite e coral" (claro e escuro), janelas com campos que cabem acima do teclado, meses futuros na Início e no Resumo, e o valor da parcela na compra parcelada
- Touches: `src/ui-kit/tokens.css`, `src/app/layout.tsx`, `src/ui-kit/{AppShell,Button,MonthNav,QuickAdd,AmountField}`, as 10 folhas com campos, `src/monthly-overview/domain/month-window.ts`, `src/app/_server/{use-cases,overview-use-cases}.ts`, `src/ledger/domain/installment-rules.ts`, `src/app/(app)/{inicio,resumo,lancamentos/[id]}`
- Tests: cerca de 14 testes novos (unidade e componente), 3 especificações novas de ponta a ponta, e os testes existentes da Início e do Resumo atualizados para a regra nova

Intenção `261209-homologation-quick-wins`, escopo `express`, sem unidades. Metodologia de testes depois de cada camada (test-after), estratégia Minimal. Nenhuma migração de banco e nenhuma mudança de regra de acesso (NFR4).

Rastreio: cada passo cita os requisitos de `inception/requirements-analysis/requirements.md`.

## Passos

### Preparação

- [x] **Step 1. Executor de testes.** Conferir que `npx vitest run --project unit <arquivos>` roda no repositório (o executor já existe) e registrar os comandos em `unit-test-instructions.md`.

### FR1: Identidade visual "Grafite e coral"

- [x] **Step 2. Tokens claros e escuros** (FR1.1, FR1.2). Em `src/ui-kit/tokens.css`:
  - Os valores de `:root`, do bloco `@media (prefers-color-scheme: dark) :root:not(.light)` e de `:root.dark` passam para a paleta aprovada, com os mesmos valores escuros nos dois blocos escuros.
  - As cores de marca cruas (`--emerald-*`, `--gold-*`, `--ink-900`, `--ivory-100`) são trocadas pelas da paleta nova, mantendo os nomes de token que os componentes já usam. `--gold` e `--gold-ink` passam a ser o coral de destaque.
  - `--chart-1..5`, `--income` e `--destructive` são revistos para combinar com a paleta e manter o contraste.
- [x] **Step 3. Cores fora dos tokens** (FR1.3, FR1.4).
  - `src/app/layout.tsx`: `themeColor` com o fundo novo dos dois temas.
  - `src/ui-kit/AppShell/AppShell.tsx`: logo com o coral e o grafite.
  - `src/ui-kit/Button/Button.tsx`: variante `gold` com grafite e coral.
  - `src/ui-kit/PersonBalanceCard/PersonBalanceCard.tsx`: `text-gold-ink` segue o token novo, sem mudar o código.
- [x] **Step 4. Testes das cores** (FR1, NFR2). Novo `src/ui-kit/tokens.test.ts`, que lê `tokens.css` e verifica:
  - (a) contraste de pelo menos 4,5:1 nos pares de texto (texto/fundo, texto/superfície, texto da cor principal/cor principal, texto de destaque/fundo de destaque, texto secundário/fundo), nos dois temas;
  - (b) os dois blocos escuros com valores iguais;
  - (c) nenhum dos verdes antigos (`#0f5a47`, `#4cc29a`, `#0b3d31`) em `src/` fora dos emails (`src/organizers/infrastructure/invitation-mailer.ts`, que fica fora do escopo).
  
  Rodar o teste.

### FR2: Janelas visíveis com o teclado aberto

- [x] **Step 5. A tela encolhe com o teclado** (FR2.3).
  - `src/app/layout.tsx`: `viewport.interactiveWidget = "resizes-content"`.
  - Novo componente cliente `src/ui-kit/ViewportFit/ViewportFit.tsx`, montado uma vez no `layout.tsx`. Ele:
    - escreve em `--app-vh` a altura de `window.visualViewport`, atualizada em `resize`;
    - num `focusin` dentro de `[role="dialog"]` ou `[role="alertdialog"]`, rola o campo focado para a área visível com `scrollIntoView({ block: "center" })`, depois que a área visível muda.
  - Sem `visualViewport`, nada muda.
- [x] **Step 6. As folhas cabem e rolam** (FR2.1, FR2.2).
  - Nova classe utilitária `.sheet-fit` em `src/app/globals.css`, com `max-height: var(--app-vh, 100dvh)`, `overflow-y: auto` e `overscroll-behavior: contain`.
  - Ela é aplicada às folhas presas à base da tela, no lugar de `max-h-[100dvh]` ou `max-h-[90dvh]`, ou onde hoje não há limite:
    - `QuickAdd.tsx`
    - `IncomeSourceForm.tsx`
    - `OneOffIncomeForm.tsx`
    - `StartingWealthForm.tsx`
    - `MonthIncomeDialog.tsx`, mantendo o rodapé `sticky`
    - `CardDialog.tsx`
    - `InviteDialog.tsx`
    - `CategoryDialog.tsx`
    - a folha de criação do `OrganizerSwitcher.tsx`
    - o diálogo de escopo de `lancamentos/[id]/EditScreen.tsx`, se tiver campos
  - O botão de salvar continua dentro da área que rola ou fica fixo no rodapé visível.
- [x] **Step 7. Testes do teclado** (FR2).
  - Novo `src/ui-kit/ViewportFit/ViewportFit.test.tsx` (jsdom com `visualViewport` simulado): `--app-vh` muda com `resize`; o foco num campo dentro de um diálogo chama `scrollIntoView`; nada quebra sem `visualViewport`.
  - Nova `e2e/quick-wins/keyboard.spec.ts`: com a tela reduzida a 412×400 (a altura que sobra com o teclado aberto), abre o lançamento rápido, a renda do mês, a categoria e o convite. Em cada um, foca o primeiro campo e confere que o campo e o botão de salvar estão visíveis, ou ficam visíveis depois de rolar a folha. Roda o axe.
  - Rodar os dois.

### FR3: Meses futuros na Início e no Resumo

- [x] **Step 8. Regra do limite** (FR3.1, FR3.2). Em `src/monthly-overview/domain/month-window.ts`:
  - `futureLimit(current, lastTransactionMonth | null)`: o mais distante entre `addMonths(current, 1)` e `lastTransactionMonth`.
  - `resolveMonthUpTo(requested, now, limit)`: um mês válido e até `limit` é aceito; qualquer outro volta ao mês atual.
  - `resolveMonth` continua igual para a Divisão e os demais leitores (FR3.3).
- [x] **Step 9. Testes da regra** (FR3.1, FR3.2). Em `month-window.test.ts`:
  - sem lançamentos, o limite é o mês seguinte;
  - com parcelas até 3 meses à frente, o limite é o mês da última;
  - um último mês no passado não reduz o limite;
  - o mês do endereço além do limite volta ao atual;
  - um mês malformado volta ao atual.
  
  Rodar.
- [x] **Step 10. Servidor da Início e do Resumo** (FR3.1, FR3.2, FR3.4, NFR3, NFR4).
  - Em `src/app/_server/use-cases.ts` (`readHome`) e em `overview-use-cases.ts` (`loadHomeFor`, `loadSummaryFor`), o mês pedido é resolvido dentro da transação da pessoa:
    1. Uma leitura de `ledger.getTransactionMonthRange([organizerId])`, a leitura já existente, sem consulta nova.
    2. O cálculo de `futureLimit`.
    3. `resolveMonthUpTo`.
  - Só depois disso vem o `ensureMonth`, que cria as contas fixas daquele mês, como hoje (FR3.4). O SQL só cria até 12 meses à frente, e um mês além do limite nunca chega ao `ensureMonth`.
  - `HomeData` e `SummaryData` ganham `lastMonth`, o limite.
  - `loadSummaryFor` e a navegação do Resumo usam o mesmo caminho.
- [x] **Step 11. Testes do servidor** (FR3.1, FR3.2, FR3.4, NFR4). Nos testes de unidade de `use-cases`/`overview-use-cases`, com os dublês em memória:
  - um mês futuro dentro do limite abre, e as contas fixas aparecem nele;
  - um mês além do limite volta ao atual, sem chamar `ensureMonth` nele;
  - `lastMonth` sai calculado.
  
  Rodar.
- [x] **Step 12. Tela** (FR3.1, FR3.5, FR3.7).
  - `src/ui-kit/MonthNav/MonthNav.tsx` ganha a propriedade opcional `lastMonth`. Sem ela, nada muda nas outras telas: a seta para no mês atual, e Painel, Divisão e Rendimentos continuam iguais (FR3.3).
  - Com `lastMonth`, ">" para nele. O nome acessível continua "Próximo mês, indisponível" no limite.
  - Em mês futuro, aparece a marca "Futuro" ao lado do nome (`data-testid="month-future"`).
  - `HomeScreen.tsx` e `SummaryScreen.tsx` passam `lastMonth`.
  - `HomeScreen.tsx` passa ao lançamento rápido a data padrão do mês visto (FR3.5): o mesmo dia, ou o último dia do mês se ele for mais curto. Isso usa a nova propriedade `defaultDate` do `QuickAdd`, enquanto `today` continua definindo a data máxima.
- [x] **Step 13. Testes da tela e de ponta a ponta** (FR3).
  - `MonthNav.test.tsx`: o limite com `lastMonth` e a marca "Futuro".
  - `QuickAdd.test.tsx`: `defaultDate` vira a data enviada.
  - Nova `e2e/quick-wins/future-months.spec.ts`:
    - lança uma compra em 3 parcelas;
    - avança na Início até o mês da última parcela, com a marca "Futuro" e a seta desativada lá;
    - lança uma conta no mês seguinte, pela data padrão;
    - confere o Resumo do mês seguinte;
    - confere que a Divisão aberta por `?mes=` futuro mostra o mês atual sem erro;
    - roda o axe.
  - Atualizar `e2e/u5/summary.spec.ts` L76 e `e2e/u5/a11y-keyboard.spec.ts` L74–L78 e L93–L97: no Resumo, ">" no mês atual agora avança ao mês seguinte.
  - `e2e/u4-balance/dashboard.spec.ts`, `e2e/u2-income/adjust.spec.ts` e `e2e/homologacao/entrega.spec.ts` (Painel e Rendimentos) continuam como estão.
  - Rodar.

### FR4: Valor da parcela

- [x] **Step 14. Regra da conversão** (FR4.2, FR4.3, NFR5). Em `src/ledger/domain/installment-rules.ts`, `totalFromInstallment(installmentCents, count)`:
  - devolve o total em centavos inteiros (`installmentCents * count`, com inteiros seguros);
  - devolve erro `amount.max` quando passa de R$ 9.999.999,99.
  
  As validações existentes continuam sobre o total.
- [x] **Step 15. Teste da regra** (FR4.2, FR4.3). Em `installment-rules.test.ts`:
  - R$ 100,00 × 3 = R$ 300,00;
  - o limite máximo;
  - uma contagem inválida.
  
  Rodar.
- [x] **Step 16. Formulários** (FR4.1, FR4.2, FR4.4).
  - Em `src/ui-kit/QuickAdd/sections.tsx` (`InstallmentsSection`) e em `form-context.ts`, um grupo de rádio "Valor total | Valor da parcela" (`data-testid="installment-amount-mode"`), que começa em "Valor total".
  - Em "Valor da parcela":
    - o campo de valor do `QuickAdd.tsx` passa a se chamar "Valor da parcela em reais";
    - a prévia mostra "Total: R$ X";
    - o envio usa `totalFromInstallment`.
  - `src/ui-kit/AmountField/AmountField.tsx` ganha as propriedades `id` e `label`, com os valores atuais como padrão.
  - O mesmo grupo entra na edição da compra parcelada em `src/app/(app)/lancamentos/[id]/EditScreen.tsx`. Ali o valor aparece como total, e em "Valor da parcela" mostra o total dividido pelas parcelas, arredondado para baixo, com o aviso de que o resto fica na última parcela.
- [x] **Step 17. Testes dos formulários** (FR4).
  - `QuickAdd.test.tsx`: em "Valor da parcela", 100,00 com 3 parcelas envia `amountCents` 30000, e o rótulo do campo muda.
  - `AmountField.test.tsx`: `id` e `label` próprios.
  - Nova `e2e/quick-wins/installment-value.spec.ts`: lança "R$ 100,00 por parcela, 3 parcelas", vê R$ 300,00 no total e R$ 100,00 em cada um dos 3 meses, e roda o axe.
  - Rodar.

### Fechamento

- [ ] **Step 18. Verificação completa** (NFR1, NFR2). Rodar `npm run verify` (tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura, com o piso de 80% mantido) e corrigir o que falhar, sem reduzir nenhum limite.
- [x] **Step 19. Documentação.**
  - Atualizar os comentários de cabeçalho dos arquivos tocados que citam "never a future month", para a regra nova da Início e do Resumo.
  - Registrar em `code-summary.md` o que foi feito e o que ficou de fora: os emails verdes, e os meses futuros no Painel e na Divisão.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:659eeafd0f30d494769a14c4e83a9b19b2edf307f334337a60dc7f241f6e15b0",
  "contract_sha256": "sha256:f7beb30365b91b6647b1c452d04cc9a4d3acdc03e181f7afd85dbbebd4e5fd9a"
}
```
