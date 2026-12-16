# Plano do código: teclado, data do gasto e vírgula automática

## Summary

- Builds: folhas que ficam acima do teclado do iPhone, "Novo gasto" sem teclado ao abrir, um campo de data comum com a linha "Quando" e o campo de valor com os dígitos entrando pelos centavos
- Touches: src/ui-kit/ViewportFit, Sheet, AmountField, DateField (novo), QuickAdd, src/shared-kernel/amount-input.ts, os cinco outros campos de data, src/app/globals.css e os testes de unidade e de ponta a ponta que digitam valores ou datas
- Tests: cerca de 25 testes novos (unidade e componentes) e 4 testes novos de ponta a ponta, mais a atualização dos testes existentes que digitam valores (cerca de 60 preenchimentos) ou abrem a data por "Hoje · Casa"

Trabalho sem unidades (escopo express), numa branch curta `feature/keyboard-date-amount` criada a partir de `develop`. Nenhuma mudança no banco, em variáveis de ambiente, em cabeçalhos de segurança ou em dependências.

## Passos

- [x] **Step 1: Branch e preparação.** Criar `feature/keyboard-date-amount` a partir de `origin/develop`. Conferir que os comandos de `unit-test-instructions.md` rodam no estado atual e anotar os números de partida.

- [x] **Step 2: Regra dos centavos (FR5.2, FR5.3, FR5.6, NFR1).** Em `src/shared-kernel/amount-input.ts`, acrescentar `amountFromDigits(raw: string): { text: string; cents: number }`:
  - fica só com os dígitos do texto e tira os zeros à esquerda;
  - limita a 9 dígitos (R$ 9.999.999,99);
  - formata por `formatAmountInput`;
  - devolve texto vazio quando não há dígito.

  Tudo com aritmética de inteiros e texto. `parseAmountInput` e `normalizeAmountInput` continuam, porque outros lugares os usam.

- [x] **Step 3: Testes da regra dos centavos.** Em `src/shared-kernel/amount-input.test.ts`, testar:
  - 1, 2, 5 e 0 → 0,01 / 0,12 / 1,25 / 12,50;
  - apagar um dígito de "12,50" → 1,25;
  - "1234567,89" → 1.234.567,89;
  - um décimo dígito é ignorado;
  - texto colado "R$ 12,50" → 12,50;
  - vazio → "" e 0.

  Rodar.

- [x] **Step 4: Atalhos de data (FR3.2, FR4.3).** Criar `src/ui-kit/DateField/date-shortcuts.ts`, com funções puras sobre datas ISO (`yyyy-mm-dd`) feitas com aritmética de calendário UTC, sem fuso:
  - `shiftIsoDate(iso, days)`;
  - `isWithin(iso, min?, max?)`;
  - `shortcutsFor(today, min?, max?)`, que devolve "Hoje" e "Ontem" só quando cabem nos limites;
  - `longDateLabel(iso)`, por exemplo "seg., 14 de dez.", por `Intl.DateTimeFormat('pt-BR')` com `timeZone: 'UTC'`.

- [x] **Step 5: Testes dos atalhos de data.** Em `src/ui-kit/DateField/date-shortcuts.test.ts`, testar:
  - virada de mês e de ano (1º de janeiro → 31 de dezembro);
  - um `min` igual a hoje esconde "Ontem";
  - um `max` antes de hoje esconde "Hoje";
  - o rótulo em pt-BR.

  Rodar.

- [x] **Step 6: Folha acima do teclado (FR1.1 a FR1.5).**
  - Em `src/ui-kit/ViewportFit/ViewportFit.tsx`:
    - publicar também `--keyboard-inset` = `max(0, innerHeight − visualViewport.height − visualViewport.offsetTop)` (zero no Android com `resizes-content`, a altura do teclado no iPhone);
    - ouvir o `resize` e o `scroll` da `visualViewport`;
    - trocar o `scrollIntoView` (que rola a página inteira) por uma rolagem só da caixa rolável mais próxima dentro do diálogo, até o campo ficar entre o topo dela e a borda de cima do teclado.
  - Em `src/app/globals.css`, `.sheet-fit` passa a usar `bottom: var(--keyboard-inset, 0px)` no celular e `max-height: calc(var(--app-vh, 100dvh))`, de modo que a folha encosta logo acima do teclado e volta à base quando ele fecha.
  - Em `src/ui-kit/Sheet/Sheet.tsx`, deixar uma só caixa rolável (o corpo), tirando o `overflow-y: auto` do próprio conteúdo, para a rolagem não escapar para a página (FR1.2).
  - O layout do computador (a partir de 768 px) não muda.

- [x] **Step 7: Foco ao abrir (FR2.1, FR2.2).** Em `Sheet.tsx`, acrescentar a propriedade `initialFocus?: "field" | "sheet"`, com padrão `"field"`, para que as outras folhas fiquem como estão. Com `"sheet"`, o foco vai para o próprio diálogo (`tabIndex={-1}`, anunciado pelo título) e nenhum campo recebe foco, então o teclado não abre.

- [x] **Step 8: Testes da folha e do ajuste ao teclado.**
  - Em `src/ui-kit/ViewportFit/ViewportFit.test.tsx`:
    - `--keyboard-inset` com o teclado sobreposto (altura menor, `offsetTop` maior que zero);
    - zero quando a janela encolhe junto;
    - zero de novo quando o teclado fecha;
    - a rolagem acontece no corpo do diálogo e não no documento.
  - Em `src/ui-kit/Sheet/Sheet.test.tsx`:
    - `initialFocus="sheet"` foca o diálogo e não o campo;
    - o padrão continua focando o primeiro campo.

  Rodar.

- [x] **Step 9: Campo de valor como app de banco (FR5.1 a FR5.8).** Em `src/ui-kit/AmountField/AmountField.tsx`:
  - `inputMode="numeric"`;
  - o `onChange` passa por `amountFromDigits`;
  - o cursor é posto no fim depois de cada mudança e ao focar (FR5.7);
  - o rótulo acessível e o `placeholder="0,00"` ficam;
  - os valores que já chegam preenchidos continuam vindo por `formatAmountInput` (FR5.5).

  Os nove lugares que usam o campo herdam a regra sem mudar de código (FR5.8).

- [x] **Step 10: Testes do campo de valor.** Em `src/ui-kit/AmountField/AmountField.test.tsx`:
  - digitar 1250 mostra 12,50 e entrega 1250 centavos;
  - apagar mostra 1,25;
  - colar "12,50" dá 12,50;
  - `inputMode` é numérico;
  - um valor preenchido recebe um dígito à direita.

  Rodar.

- [x] **Step 11: Campo de data comum (FR3.1 a FR3.4, FR4.1 a FR4.3, NFR2).** Criar `src/ui-kit/DateField/DateField.tsx`:
  - um grupo rotulado (por padrão "Quando") com os atalhos "Hoje" e "Ontem", botões de pelo menos 44 × 44 px com `aria-pressed`;
  - um "Outra data" que é o `<input type="date">` do celular, por cima do botão e transparente, para o toque abrir o calendário nativo (no computador, `showPicker()` quando existe);
  - a data escolhida escrita ao lado;
  - limites `min` e `max` por propriedade;
  - apagar a data volta à anterior;
  - `testId` do campo nativo por propriedade, para os testes atuais (`record-date` e os demais) continuarem encontrando o campo.

- [x] **Step 12: Testes do campo de data.** Em `src/ui-kit/DateField/DateField.test.tsx`:
  - começa no valor recebido;
  - "Ontem" escolhe a véspera e fica marcado;
  - a data nativa muda o valor e desmarca os atalhos;
  - apagar volta à data anterior;
  - um atalho fora dos limites não aparece;
  - o rótulo personalizado aparece.

  Rodar.

- [x] **Step 13: "Novo gasto" com a linha "Quando" e sem teclado (FR2, FR3).** Em `src/ui-kit/QuickAdd/QuickAdd.tsx`:
  - a folha usa `initialFocus="sheet"`;
  - a linha "Quando" (`DateField`, com `max` de 12 meses à frente e começando em hoje) fica sempre visível;
  - o antigo botão "Hoje · Casa" (`quick-add-context`) passa a mostrar só o organizador. Ele abre o painel de organizador quando há mais de um, e com um só vira texto (FR3.5);
  - o painel deixa de ter a data.

  Em `src/ui-kit/QuickAdd/QuickAdd.test.tsx`, atualizar os testes que abriam a data por "Hoje · Casa" e acrescentar:
  - a data visível sem toque;
  - "Ontem" salva a véspera;
  - abrir a folha não foca o valor;
  - o organizador separado.

  Ajustar `src/app/(app)/inicio/HomeScreen.test.tsx` e `src/app/(app)/painel/PanelQuickAdd.test.tsx` onde dependem do foco ou do contexto. Rodar.

- [x] **Step 14: Os outros cinco campos de data (FR4.1, FR4.2, FR4.4).** Trocar o `<input type="date">` por `DateField` em:
  - `src/app/(app)/lancamentos/[id]/EditScreen.tsx`;
  - `src/ui-kit/InvoiceRecordForm/InvoiceRecordForm.tsx`;
  - `src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx`;
  - `src/app/(app)/investimentos/SavingsDialogs.tsx`;
  - `src/app/(app)/vr-va/BenefitsDialogs.tsx`.

  Cada um mantém o rótulo, os limites, o `testId` e o valor salvo de hoje. Atualizar e rodar os testes de componentes desses arquivos.

- [x] **Step 15: Testes de unidade que digitam valores.** Nos cerca de 12 arquivos `*.test.tsx` que digitam no campo de valor, passar a digitar os centavos ("50" vira "5000", ou "50,00" quando o teste preenche o texto inteiro), sem mudar o que cada teste confere. Rodar.

- [x] **Step 16: Testes de ponta a ponta existentes.**
  - Nos cerca de 40 arquivos de `e2e/` que preenchem valores (cerca de 60 preenchimentos, inclusive `e2e/homologacao/entrega.spec.ts`, que a entrega roda em homologação), escrever o valor com os centavos ("50" vira "50,00"), mantendo o que cada teste confere.
  - Nos testes que abriam a data por `quick-add-context` (`e2e/u4/record.spec.ts`, `e2e/u4/recurring.spec.ts`, `e2e/quick-wins/future-months.spec.ts`, `e2e/u5-cards/purchase.spec.ts`, `e2e/usability/quick-wins.spec.ts` e os demais), usar a linha "Quando".
  - Os testes que esperam o foco no valor ao abrir passam a tocar no valor antes.

- [x] **Step 17: Testes de ponta a ponta novos (NFR3).** Em `e2e/keyboard-date/`:
  - `ios-keyboard.spec.ts`, com um script de início que troca `window.visualViewport` por uma área visível que encolhe e se desloca sem a página encolher (o teclado do iPhone), em duas folhas ("Novo gasto" e editar gasto). Confere que:
    - o campo em foco fica acima da borda do teclado;
    - a página não rolou;
    - a folha volta à base quando o teclado fecha.
  - `date-row.spec.ts`: "Ontem" e "Outra data" gravam a data certa, que aparece na lista.
  - `amount-cents.spec.ts`: digitar 1, 2, 5 e 0 registra R$ 12,50.
  - `no-keyboard-on-open.spec.ts`: abrir "Novo gasto" deixa o foco fora dos campos.

  Todos com o axe sem violações. Rodar.

- [x] **Step 18: Tipos, lint e formatação.** `npx tsc --noEmit`, `npx eslint . --max-warnings=0` e `npx prettier --check .`, corrigindo o que aparecer.

- [x] **Step 19: Documentação e rastreio.** Comentários de cabeçalho dos arquivos alterados citando a intenção 261215 e os FR; `code-summary.md` e `traceability.json` no registro.

## Rastreio

| Requisito | Passos |
| --- | --- |
| FR1.1 a FR1.5 | 6, 8, 17 |
| FR2.1 a FR2.3 | 7, 8, 13, 17 |
| FR3.1 a FR3.5 | 4, 5, 11, 12, 13, 17 |
| FR4.1 a FR4.4 | 4, 11, 14 |
| FR5.1 a FR5.8 | 2, 3, 9, 10, 15, 16, 17 |
| NFR1 | 2, 3 |
| NFR2 | 11, 17 |
| NFR3 | 3, 5, 8, 10, 12, 13, 15, 16, 17 |
| NFR4 | conferência num iPhone em homologação, por você, depois da publicação |
| NFR5 | Lighthouse do `deliver.yml` depois do merge |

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
