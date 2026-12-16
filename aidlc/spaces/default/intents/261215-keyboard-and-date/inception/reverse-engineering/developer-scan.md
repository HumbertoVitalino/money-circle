# Varredura de código do desenvolvedor: money-circle (intenção 261215-keyboard-and-date)

Varredura FOCADA, feita pelo agente desenvolvedor sozinho, no commit `db1bd1d` com a árvore de trabalho como está no disco (a branch `feature/brand-identity-rest` tem a U4 da intenção 261214-brand-identity em andamento, sem commit: `QuickAdd.tsx` +279/−262 linhas, `TextField.tsx` e `layout.tsx` alterados). Pedido: (1) no celular, ao abrir a folha de registrar um gasto, a folha "sobe" e o teclado cobre os campos; (2) preencher a data do gasto não é intuitivo. Nenhum teste, build ou programa do projeto foi executado.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - src/ui-kit/Sheet/Sheet.tsx
  - src/ui-kit/ViewportFit/ViewportFit.tsx
  - src/ui-kit/QuickAdd/QuickAdd.tsx
  - src/ui-kit/QuickAdd/sections.tsx
  - src/ui-kit/AmountField/AmountField.tsx
  - src/ui-kit/InvoiceRecordForm/InvoiceRecordForm.tsx
  - src/ui-kit/TransactionRow/group-by-day.ts
  - src/app/layout.tsx
  - src/app/globals.css
  - design-system/ (só `README.md`, que é tudo o que a pasta tem hoje)
- **Skimmed only**:
  - src/app/(app)/painel/PanelQuickAdd.tsx (abertura do formulário, L100 a L260)
  - src/app/(app)/inicio/HomeScreen.tsx (abertura do `QuickAdd` e o (+), L190 a L300)
  - src/app/(app)/lancamentos/[id]/EditScreen.tsx (`maxDate`, campo de data, diálogo de escopo)
  - src/app/(app)/investimentos/SavingsDialogs.tsx e src/app/(app)/vr-va/BenefitsDialogs.tsx (`DialogSheet` e campos de data)
  - src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx (campo de data)
  - src/ui-kit/TextField/TextField.tsx (só a diferença sem commit: `FIELD_CONTROL`)
  - src/ui-kit/tokens.css (só as linhas de `--layer-*`, `--motion-*` e `--radius-field`)
  - src/ui-kit/Sheet/Sheet.test.tsx, src/ui-kit/ViewportFit/ViewportFit.test.tsx, src/ui-kit/QuickAdd/QuickAdd.test.tsx (nomes dos casos e linhas da data)
  - src/ui-kit/ConfirmDialog/, src/ui-kit/LegalDocumentDialog/, src/ui-kit/OrganizerSwitcher/, src/ui-kit/BottomNav/, src/ui-kit/Toast/ (só busca de posição fixa e de altura)
  - o resto de src/ui-kit/ e src/app/ (só a listagem das pastas e a lista dos 13 usuários do `Sheet`)
  - fora do conjunto da varredura, só para contexto: e2e/quick-wins/keyboard.spec.ts (L1 a L80), nomes dos specs que tocam `record-date` e `quick-add-context`, linhas de versão do package.json
- **Left out**:
  - node_modules/
  - .next/
  - coverage/
  - graphify-out/
  - a instalação e o espaço do AI-DLC (.claude/, aidlc/)
  - os valores dos arquivos .env*
  - tudo fora de src/ui-kit/, src/app/ e design-system/ não foi aberto (supabase/, tests/, scripts/, docs/, .github/ e o resto de src/)

### Packages Found
- money-circle — aplicação web Next.js (App Router) — TypeScript — organizador financeiro pessoal e de casal (Orçabeto); pacote único, sem workspaces

### Build System
- **Type**: npm (package.json), Next.js 16, Tailwind CSS 4 configurado no CSS
- **Config Files**: package.json, src/app/globals.css (`@theme inline`, `@utility`), src/ui-kit/tokens.css
- **Build Dependencies**: src/app/layout.tsx → src/ui-kit/ViewportFit; src/ui-kit/QuickAdd → src/ui-kit/Sheet → radix-ui `Dialog`; globals.css → tokens.css

### APIs Discovered
- Server Actions — src/app/(app)/actions.ts e ledger-actions.ts — o `QuickAdd` usa `recordTransactionAction` e `recordOptionsAction`; o Painel usa também `panelRecordContextAction` (sem mudança desde a base anterior)
- Contrato de entrada do registro — `QuickAddInput` (QuickAdd.tsx L83 a L99): `occurredOn` só é enviado quando a tela recebe `today` (L464)

### Frameworks & Libraries
- next — ^16.4.6 — `generateViewport` com `interactiveWidget`
- react — ^19.3.1 — interface
- radix-ui — ^1.8.1 — `Dialog` do `Sheet` (foco, Esc, toque fora, trava de rolagem)
- tailwindcss — ^4.3.5 — utilidades `sheet-fit`, `motion-sheet`, `type-*`
- next/font/google — Shantell Sans (títulos) e Atkinson Hyperlegible Next (leitura), desde a intenção 261214 (layout.tsx L19 a L29)

### Test Coverage
- **Test Directories**: src/**/*.test.tsx ao lado do código; e2e/ (Playwright)
- **Test Frameworks**: Vitest com Testing Library e jsdom; Playwright (Chromium emulando Pixel 7)
- **Coverage Config**: presente (vitest.config.ts, piso de 80% de linhas; não reaberto)
- Testes que tocam a área: `Sheet.test.tsx` (L79 "puts the focus on the first field when it opens"), `ViewportFit.test.tsx` (altura e `scrollIntoView`), `QuickAdd.test.tsx` (L277 a L284 e L361 a L366: abrir "Hoje · Casa", `record-date`, `max`, limpar volta à data inicial), e2e/quick-wins/keyboard.spec.ts (teclado emulado por uma janela de 412 x 400) e nove specs que tocam `record-date` ou `quick-add-context`

### Code Quality Indicators
- **Linting**: ESLint e Prettier na raiz (não reabertos nesta varredura)
- **CI/CD**: .github/workflows/ci.yml e deliver.yml (não reabertos)
- **Documentation**: comentário de cabeçalho em cada arquivo lido, com o rastreio a FR/NFR das intenções 261209 e 261214; design-system/README.md diz que a pasta é obsoleta e aponta para docs/marca/

### Technical Debt Signals
- `Sheet.tsx` L108 a L113 e globals.css L129 a L133: duas caixas roláveis aninhadas (o próprio `Dialog.Content` com `sheet-fit`, que traz `overflow-y: auto`, e o corpo com `overflow-y-auto`).
- `ViewportFit.tsx` L42 a L45: só lê `visualViewport.height`; não lê `offsetTop` nem escuta o evento `scroll` da `visualViewport`, e a folha continua presa à base da viewport de layout.
- `ViewportFit.tsx` L22 a L25: `scrollIntoView({ block: "center" })` rola todos os ancestrais roláveis, inclusive o documento, e não só o corpo da folha.
- Seis campos de data nativos (`<input type="date">`), cada um com as próprias classes e limites, sem componente comum: QuickAdd.tsx L706 a L714, EditScreen.tsx L730 a L739, InvoiceRecordForm.tsx L108 a L116, OneOffIncomeForm.tsx (≈L192 a L197, via `TextField`), SavingsDialogs.tsx L289 a L295, BenefitsDialogs.tsx L291 a L297.
- `maxDate` repetida em QuickAdd.tsx L198 a L200 e EditScreen.tsx L191 a L193 (já registrada na base).
- QuickAdd.tsx tem 785 linhas na árvore de trabalho.
- Nenhum `eslint-disable`, `@ts-ignore`, TODO, FIXME ou HACK nos arquivos lidos.

## Handoff Summary
- **Intent-relevant finding**:
  - A folha de "Novo gasto" é o `QuickAdd` (src/ui-kit/QuickAdd/QuickAdd.tsx L208 a L216 e L244 a L785), desenhada pelo `Sheet` comum (L518 a L525) e aberta pelo (+) da Início (src/app/(app)/inicio/HomeScreen.tsx L196 a L199 e L278 a L288) e do Painel (src/app/(app)/painel/PanelQuickAdd.tsx L128 a L166).
  - O `Sheet` (src/ui-kit/Sheet/Sheet.tsx L108 a L113) é `fixed inset-x-0 bottom-0` com `sheet-fit` (`max-height: var(--app-vh, 100dvh)`, globals.css L129 a L133), sobe com `translateY(100%)` em 240 ms (globals.css L186 a L189 e L231 a L232) e põe o foco no primeiro campo ao abrir (Sheet.tsx L95 a L102). No `QuickAdd` esse campo é o valor com `inputMode="decimal"` (AmountField.tsx L58 a L64), então o teclado abre sozinho enquanto a folha ainda está subindo.
  - O viewport pede `interactiveWidget: "resizes-content"` (src/app/layout.tsx L46 a L60), que o Chrome do Android respeita e o Safari do iOS ignora. O `ViewportFit` (src/ui-kit/ViewportFit/ViewportFit.tsx L27 a L63) só encolhe a altura máxima por `--app-vh` e chama `scrollIntoView` depois de 350 ms ou da troca de altura. Hipótese para o "modal sobe": onde o teclado cobre a página sem redimensionar (iOS), a folha continua presa à base da viewport de layout, atrás do teclado, e o navegador ou o `scrollIntoView` desloca a página inteira para mostrar o campo.
  - A data do gasto fica escondida atrás do botão "Hoje · Casa" (QuickAdd.tsx L642 a L653, rótulo L515 por `dayLabel`), que mistura data e organizador; ao tocar, abre um painel com um `<input type="date">` nativo rotulado "Data" (L702 a L715), com `max` de 12 meses à frente, sem `min`, e que volta à data inicial quando apagado (L712).
- **Risks / follow-up**:
  - A U4 da intenção 261214 está sem commit na mesma branch: `QuickAdd.tsx` e `TextField.tsx` mudaram na árvore de trabalho, e a correção precisa partir desse estado.
  - Testes que fixam o comportamento atual: `Sheet.test.tsx` L79 (foco no primeiro campo), `QuickAdd.test.tsx` L277 a L284 e L361 a L366 (data atrás de "Hoje · Casa"), nove specs ponta a ponta que tocam `record-date` ou `quick-add-context`, e e2e/quick-wins/keyboard.spec.ts.
  - O teste de teclado (e2e/quick-wins/keyboard.spec.ts L22 a L23) emula o teclado encolhendo a janela inteira, o que reproduz o `resizes-content` do Android e não o teclado que cobre a página do iOS; a hipótese precisa ser confirmada num aparelho.
  - Mudar o `Sheet` ou o `ViewportFit` alcança as 13 folhas que os usam, não só o `QuickAdd`.
