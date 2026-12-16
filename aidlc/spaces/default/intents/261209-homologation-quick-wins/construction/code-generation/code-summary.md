# Resumo do código: ajustes rápidos de homologação (261209)

Escopo express, sem Units, profundidade Minimal, estratégia de testes Minimal, metodologia test-after. Branch `feature/homologation-quick-wins`; nada foi commitado nem enviado. Nenhuma migração, nenhuma mudança de RLS, nenhum segredo, nenhuma dependência nova.

## Por requisito

### FR1. Paleta "Grafite e coral" (Steps 2 a 4)

- `src/ui-kit/tokens.css` (modificado): paleta clara e escura aprovadas, com os mesmos nomes de token. Cores cruas novas (`--graphite-*`, `--coral-*`); `--gold-500`, `--gold-300`, `--ivory-100` e `--ink-900` mantidos como nomes, apontando para a paleta nova. `--gold` é o coral do botão de lançar, `--gold-ink` o coral de texto. Novo token `--gold-foreground` (branco no claro, #1c1c1e no escuro) para o texto sobre o coral. Os dois blocos escuros (`@media` e `:root.dark`) têm valores iguais. Gráficos, `--income` e `--destructive` revistos.
- `src/app/globals.css` (modificado): `--color-gold-foreground`.
- `src/app/layout.tsx` (modificado, FR1.3): `themeColor` #f5f4f2 (claro) e #141416 (escuro).
- `src/ui-kit/AppShell/AppShell.tsx` (modificado, FR1.4): logo em grafite e coral.
- `src/ui-kit/Button/Button.tsx` (modificado, FR1.4): nova variante `cta` (coral com `text-gold-foreground`); a variante `gold` continua com a mesma classe e passa a sair na paleta nova pelos tokens.
- `src/app/(app)/inicio/HomeScreen.tsx` e `src/ui-kit/QuickAdd/QuickAdd.tsx`: o botão flutuante "+ Lançar" e o "Registrar" usam `cta`.
- Testes: `src/ui-kit/tokens.test.ts` (novo) confere os valores das duas paletas, a igualdade dos dois blocos escuros, contraste de 4,5:1 nos pares de texto e de 3:1 nos pares não textuais, nos dois temas, e que nenhum verde antigo sobrou em `src/` (fora o `invitation-mailer.ts`, fora de escopo). `src/ui-kit/States/States.test.tsx` ganhou o teste do botão coral.

### FR2. Janelas com o teclado aberto (Steps 5 a 8)

- `src/ui-kit/ViewportFit/ViewportFit.tsx` (novo, FR2.3): grava `--app-vh` com a altura de `visualViewport` e, ao focar um campo dentro de um diálogo, rola o campo para o centro no próximo redimensionamento (ou após 350 ms).
- `src/app/layout.tsx`: `interactiveWidget: "resizes-content"` e `<ViewportFit />` no `body`.
- `src/app/globals.css`: utilitário `sheet-fit` (altura máxima `var(--app-vh, 100dvh)`, rolagem interna, `overscroll-behavior: contain`).
- `sheet-fit` aplicado em (FR2.2): `QuickAdd.tsx`, `IncomeSourceForm.tsx`, `OneOffIncomeForm.tsx`, `StartingWealthForm.tsx`, `CardDialog.tsx`, `InviteDialog.tsx`, `CategoryDialog.tsx`, a folha de criação de `OrganizerSwitcher.tsx` e o diálogo de escopo de `EditScreen.tsx`. Em `MonthIncomeDialog.tsx`, `max-h-[90dvh]` trocado por `sheet-fit`, mantendo a rolagem interna e o rodapé fixo.
- Testes: `src/ui-kit/ViewportFit/ViewportFit.test.tsx` (novo, 7 testes); `e2e/quick-wins/keyboard.spec.ts` (novo, 4 testes, janela de 412×400 px simulando o teclado aberto: lançamento rápido com "Mais opções", entrada do mês, categoria e convite, com o axe).

### FR3. Meses futuros na Início e no Resumo (Steps 9 a 13)

- `src/monthly-overview/domain/month-window.ts` (modificado): `futureLimit(current, lastTransactionMonth)` = o maior entre o mês seguinte e o último mês com lançamento; `resolveMonthUpTo(requested, now, limit)` aceita o mês pedido até o limite e volta ao mês atual fora dele (FR3.2). `resolveMonth` não mudou (Painel, Divisão e Rendimentos, FR3.3).
- `src/app/_server/use-cases.ts` (modificado): `forwardMonthOf` faz uma só leitura, `LedgerPortV2.getTransactionMonthRange` (NFR3), antes de `ensureMonth`, que roda como hoje (FR3.4); um mês além do limite nunca chega a `ensureMonth` (NFR4). `readHome` virou um invólucro de `readHomeWith`, que devolve `lastMonth`.
- `src/app/_server/overview-use-cases.ts` (modificado): o Resumo usa o mesmo limite (`readSummaryWith`, `SummaryData.lastMonth`); `loadHomeFor` passa o mês cru para o servidor validar.
- `src/ui-kit/MonthNav/MonthNav.tsx` (modificado, FR3.1, FR3.7): prop opcional `lastMonth`; sem ela, ">" para no mês atual como antes. Em mês futuro aparece a marca "Futuro" (`data-testid="month-future"`).
- `src/app/(app)/inicio/HomeScreen.tsx` e `src/app/(app)/resumo/SummaryScreen.tsx`: passam `lastMonth` ao MonthNav.
- `src/ledger/domain/transaction-rules.ts` (modificado, FR3.5): `defaultDateInMonth(month, today)` dá a data padrão num mês futuro (o mesmo dia, ou o último dia do mês), limitada à janela de 12 meses que o lançamento já aceita. `QuickAdd.tsx` ganhou a prop `defaultDate`.
- FR3.6: a exportação (`src/monthly-overview/application/export-transactions.ts`) não foi tocada.
- Testes: `month-window.test.ts` (+7), `src/app/_server/overview-use-cases.test.ts` (novo, 8: limite, falha de leitura, parcelas até o último mês com uma só leitura, conta fixa criada no mês futuro, mês além do limite nunca criado, Resumo), `MonthNav.test.tsx` (+3), `SummaryScreen.test.tsx` (fixture e +2), `HomeScreen.test.tsx` (+2), `QuickAdd.test.tsx` (+2 da data padrão), `transaction-rules.test.ts` (+3). Ponta a ponta: `e2e/quick-wins/future-months.spec.ts` (novo) e os ajustes de `e2e/u5/summary.spec.ts` e `e2e/u5/a11y-keyboard.spec.ts`, onde ">" no mês atual do Resumo agora avança.

### FR4. Valor da parcela (Steps 14 a 17)

- `src/ledger/domain/installment-rules.ts` (modificado, FR4.2, FR4.3, NFR5): `totalFromInstallment(installmentCents, installmentCount)` multiplica só inteiros; recusa total acima de R$ 9.999.999,99 (`amount.max`), quantidade fora de 2 a 24 e parcela que não seja um número inteiro de centavos de pelo menos 1.
- `src/ui-kit/QuickAdd/form-context.ts` e `src/ui-kit/QuickAdd/sections.tsx` (modificados, FR4.1): `AmountModeChoice`, rádios nativos "Valor total | Valor da parcela" num `fieldset` com legenda "O valor digitado é" (`data-testid="installment-amount-mode"`), com "Valor total" marcado por padrão; em "Valor da parcela", a linha "Total: R$ X" (`installment-total`).
- `src/ui-kit/QuickAdd/QuickAdd.tsx` (modificado): em "Valor da parcela" o campo se chama "Valor da parcela em reais", a prévia e a validação usam o total, e o servidor recebe sempre o total. Aviso próprio quando o total passa do máximo.
- `src/ui-kit/AmountField/AmountField.tsx` (modificado, FR4.4): prop `label` (padrão "Valor em reais"); `id` já existia.
- `src/app/(app)/lancamentos/[id]/EditScreen.tsx` (modificado): o mesmo controle na edição da compra (`edit-amount-mode`). Em "Valor da parcela" mostra o total dividido pela quantidade, arredondado para baixo (`installmentShare`), com o aviso de que o resto fica na última parcela; o que se envia continua sendo o total.
- Testes: `installment-rules.test.ts` (+9), `QuickAdd.test.tsx` (+3), `AmountField.test.tsx` (+2), `EditScreen.test.tsx` (+4), `e2e/quick-wins/installment-value.spec.ts` (novo: R$ 100,00 em 3x grava R$ 300,00 e mostra R$ 100,00 em cada um dos 3 meses, com o axe, e a edição mostra R$ 100,00 por parcela).

### NFRs

- NFR1: ainda não comprovado. Tipos, lint, formatação e unidade passaram dentro do `npm run verify`, mas a integração não terminou (ver "Resultados" abaixo), e ponta a ponta completo, Lighthouse e cobertura não rodaram. Fica como GAP em `traceability.json` até um `npm run verify` inteiro passar.
- NFR2: axe nos novos testes ponta a ponta (tema claro do Playwright) e contraste dos dois temas conferido em `tokens.test.ts`; o controle total/parcela é de rádios nativos com rótulo, acessível pelo teclado.
- NFR3: uma só leitura nova, `getTransactionMonthRange`, por carregamento da Início ou do Resumo (conferido em `overview-use-cases.test.ts`).
- NFR4: nenhuma regra de RLS nem migração mudou; o mês do endereço é validado no servidor.
- NFR5: só centavos inteiros.

## Decisões e desvios do plano

- Variante `cta` do botão e token `--gold-foreground`: necessários para o botão coral com texto branco (claro) e #1c1c1e (escuro) com contraste suficiente; a variante `gold` continua existindo.
- Receita (`--income`) passou a azul (#2f5d8a no claro, #8db6de no escuro), para que nenhuma tela continue verde (FR1.4).
- `readHomeWith` e `readSummaryWith` foram extraídos de `readHome` e `loadSummaryFor` só para os testes de unidade do servidor; o comportamento é o mesmo.
- `defaultDateInMonth` é uma função nova em `transaction-rules.ts`, limitada à janela de datas de 12 meses que o lançamento já aceitava.
- No e2e de meses futuros, a seta desativada é conferida pelo teclado (Enter com o foco nela), porque o Playwright não clica num botão `disabled`.
- O fundo #2c2c31 do cartão de saldo no tema escuro não foi aplicado: o `BalanceCard` continua com `bg-card`; o plano não o pedia.

## O que ficou de fora

- Os emails (`src/organizers/infrastructure/invitation-mailer.ts`, `supabase/templates`) continuam verdes, como decidido.
- O Painel, a Divisão e os Rendimentos continuam parando no mês atual; a Divisão aberta com `?mes=` futuro mostra o mês atual sem erro.
- A exportação CSV não mudou.

## Resultados dos testes

Executados nesta etapa:

- Linha de base antes de qualquer mudança: unidade com 161 arquivos e 1628 testes, todos passando.
- `npm run verify` (2026-12-08). As etapas 1 a 4 passaram:
  - tipos (`tsc --noEmit`) OK;
  - lint (`eslint . --max-warnings=0`) OK;
  - formatação (`prettier --check .`) OK;
  - unidade OK, com 164 arquivos e 1737 testes passando.
- Ponta a ponta, rodados um a um (Supabase local, `next build` e `next start` pelo Playwright):
  - `e2e/quick-wins/keyboard.spec.ts`: 4 passaram;
  - `e2e/quick-wins/future-months.spec.ts`: 1 passou;
  - `e2e/quick-wins/installment-value.spec.ts`: 1 passou;
  - `e2e/u5/summary.spec.ts`: 5 passaram;
  - `e2e/u5/a11y-keyboard.spec.ts`: 2 passaram.

Não executados, ou sem resultado:

- **Integração (`vitest --project integration`).** Não terminou. Até parar, 9 arquivos e 59 testes passaram, sem nenhuma falha de asserção. Os 96 erros registrados são todos de processo de teste que não conseguiu iniciar: `Worker exited unexpectedly with exit code 3221225794 during starting state`, código 0xC0000142 do Windows. Em seguida o Claude Code interrompeu o `verify` porque a máquina estava com pouca memória. O resultado é inconclusivo e precisa ser rodado de novo com memória livre. Esta mudança não toca em SQL, migração nem repositório.
- **Ponta a ponta completo (`playwright test`), Lighthouse do painel e cobertura (`vitest run --coverage`, piso de 80%).** Não rodaram, porque o `verify` parou antes dessas etapas. Os demais testes ponta a ponta das unidades anteriores não foram rodados nesta etapa, inclusive `e2e/homologacao/entrega.spec.ts`, `e2e/u2-income/adjust.spec.ts`, `e2e/u4-balance/dashboard.spec.ts` e as verificações do axe em outras telas com a paleta nova.
- **Tema escuro.** O axe só rodou no tema claro, que é o padrão do Playwright. O contraste do tema escuro foi conferido por cálculo em `tokens.test.ts`.
