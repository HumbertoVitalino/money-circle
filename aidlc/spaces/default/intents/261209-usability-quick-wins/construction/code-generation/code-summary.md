# Resumo do código — Pacote de usabilidade (valor rápido)

Branch: `feature/usability-quick-wins`, criada com `git switch -c` a partir de `feature/slice-3-savings`. Nada foi commitado.

## Arquivos criados

- `src/app/(app)/recorded-toast.ts`: o texto do aviso de compra no cartão e o link da fatura (FR1).
- `src/ui-kit/QuickAdd/device-memory.ts`: último organizador e último cartão lembrados no aparelho (`localStorage`, chave `orcabeto.quick-record`); nunca lança (FR3.2, FR6.2, NFR3).
- `src/ui-kit/BottomNav/destinations.ts` e `src/ui-kit/BottomNav/BottomNav.tsx`: a barra fixa com os quatro destinos (FR2, NFR1).
- `src/app/(app)/painel/PanelQuickAdd.tsx`: o "+" do painel (FR3, NFR2).
- Testes:
  - `src/app/(app)/recorded-toast.test.ts`
  - `src/ui-kit/QuickAdd/device-memory.test.ts`
  - `src/ui-kit/BottomNav/destinations.test.ts`
  - `src/ui-kit/BottomNav/BottomNav.test.tsx`
  - `src/ui-kit/Toast/Toast.test.tsx`
  - `src/app/(app)/painel/PanelQuickAdd.test.tsx`
  - `src/app/(app)/painel/ExpenseLines.test.tsx`
  - `src/app/boas-vindas/WelcomeScreen.test.tsx`
  - `e2e/usability/quick-wins.spec.ts`

## Arquivos alterados

- Servidor:
  - `src/app/_server/ledger-use-cases.ts`: `panelRecordWith` e `loadPanelRecordFor`, que leem só pelas portas que já existem.
  - `src/app/(app)/ledger-handlers.ts` e `src/app/(app)/ledger-actions.ts`: `panelRecordContextAction`.
- Formulário e aviso:
  - `src/ui-kit/QuickAdd/QuickAdd.tsx`:
    - ajuda do "Registrar" com "Escolha uma categoria", ligada ao botão (FR5);
    - chip de cartão (FR6);
    - `onRecorded` informa o cartão (FR1).
  - `src/ui-kit/QuickAdd/sections.tsx` e `src/ui-kit/QuickAdd/form-context.ts`: o cartão sai de "Mais opções" (FR6.4).
  - `src/ui-kit/Toast/Toast.tsx`: link opcional "Ver fatura" (FR1.2).
- Telas:
  - `src/app/(app)/inicio/HomeScreen.tsx` (FR1)
  - `src/app/(app)/painel/page.tsx` (FR3)
  - `src/app/(app)/painel/ExpenseLines.tsx` (FR7)
  - `src/app/boas-vindas/WelcomeScreen.tsx` (FR4)
- Barra e espaçamento (FR2.4):
  - `src/app/(app)/layout.tsx`
  - `src/app/globals.css` (`--bottom-nav-offset`)
  - `src/ui-kit/AppShell/AppShell.tsx`
  - `src/app/(app)/painel/gastos/MonthExpensesScreen.tsx`
- Testes ajustados:
  - `src/ui-kit/QuickAdd/QuickAdd.test.tsx`
  - `src/app/(app)/inicio/HomeScreen.test.tsx`
  - `src/app/(app)/ledger-handlers.test.ts`
- E2E ajustados:
  - `e2e/support/ledger.ts` (novo helper `cardToast`)
  - `e2e/u4-balance/welcome.spec.ts`
  - `e2e/u5-cards/purchase.spec.ts`
  - `e2e/homologacao/entrega.spec.ts`
  - `e2e/u4/installments.spec.ts`
  - `e2e/u4/a11y-keyboard.spec.ts`
  - `e2e/quick-wins/installment-value.spec.ts`
  - `e2e/quick-wins/future-months.spec.ts`

## Decisões de implementação

- **Último organizador lembrado no aparelho.** O "+" do painel abre no último organizador em que a pessoa lançou, lembrado no aparelho, como o cartão. Sem lembrança, ou com um organizador que não está mais na lista dela, abre no Pessoal.
- **Chip de cartão.** É um `select` nativo com nome acessível "Cartão" e mantém `data-testid="record-card"`. Com "Repetir todo mês" marcado, ele fica em "Sem cartão" e desabilitado. "Sem cartão" também é lembrado.
- **Gravação da lembrança.** Só acontece quando o registro dá certo.
- **Carregamento do formulário no painel.** O formulário só é carregado no primeiro toque no "+" (`next/dynamic`, `ssr: false`), fora da primeira parte da página (NFR2).
- **Tempo do aviso.** O aviso de compra no cartão fica 8 s na tela; os outros avisos continuam com 5 s.
- **Barra e folhas.** A barra fica em `z-30`, abaixo das folhas (z-40 e acima), e não aparece em `/lancamentos/*`. Pendências mostra a barra sem destino marcado.
- **Dados e limites.** Nenhuma migração, função SQL, elemento de dados ou regra de dinheiro foi criado ou mudado. Nenhum limite de qualidade foi mexido.

## Testes

**Executados**
- Cada camada logo depois da implementação.
- A suíte de unidade inteira (`npm run test:unit`): 182 arquivos, 1947 testes, todos passando.
- `npm run typecheck` e `npm run lint` limpos.

**Escritos mas não executados nesta etapa**

Os e2e abaixo não rodaram porque já havia um `next start` deste projeto em `localhost:3000`, que esta etapa não iniciou. O Playwright reaproveitaria esse servidor, com um build antigo. Rodar `npm run build` reescreveria o `.next` debaixo dele. Nenhuma das duas coisas foi feita, e o processo não foi parado.
- `e2e/usability/quick-wins.spec.ts`
- `e2e/u4-balance/welcome.spec.ts`
- `e2e/u5-cards/purchase.spec.ts`
- `e2e/u4/installments.spec.ts`
- `e2e/u4/a11y-keyboard.spec.ts`
- `e2e/quick-wins/installment-value.spec.ts`
- `e2e/quick-wins/future-months.spec.ts`

O `e2e/homologacao/entrega.spec.ts` só roda na entrega, depois do merge em `develop`.

**Cobertura**

O piso de 80% é medido na suíte completa, na etapa de Build and Test.

## Desvios do plano

- **E2E além dos três citados.** Quatro arquivos foram ajustados pelo item "todo outro e2e que registra com cartão": `e2e/u4/installments.spec.ts`, `e2e/u4/a11y-keyboard.spec.ts`, `e2e/quick-wins/installment-value.spec.ts` e `e2e/quick-wins/future-months.spec.ts`.
- **Prettier.** `npx prettier --check .` só aponta dois arquivos não rastreados da pessoa: `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`. Eles ficam fora deste trabalho e não foram mexidos. A caixa do passo 13 ficou aberta por isso.
- **Teste do handler.** O teste usa a função `panelRecordWith` real, com `importOriginal`, porque o arquivo de teste existente troca os casos de uso por dublês.

## Correção — volta 1 do Build and Test

- **Problema:** `src/app/(app)/painel/PanelQuickAdd.test.tsx` falhava às vezes na suíte completa com cobertura. O formulário é carregado por `next/dynamic` no primeiro toque, e sob carga esse import passava de 1 s, o limite padrão do `findByTestId`.
- **Correção (só no teste):** um `beforeAll` pré-carrega `@/ui-kit/QuickAdd/QuickAdd`, o mesmo caminho do `PanelQuickAdd`. A primeira espera pelo formulário aberto em cada teste usa `{ timeout: 5_000 }`. As asserções continuam as mesmas. O app, a configuração global de tempo do Vitest e o piso de cobertura não mudaram.
- **Verificação:**
  - O arquivo rodou 5 vezes seguidas: 7 de 7 testes passaram em todas.
  - A suíte de unidade inteira com cobertura passou: 182 arquivos, 1947 testes.
  - ESLint (`--max-warnings=0`), Prettier e `tsc --noEmit` ficaram limpos.
