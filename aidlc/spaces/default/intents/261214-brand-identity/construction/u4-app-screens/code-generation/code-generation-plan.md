# Plano de código: U4, telas do app

## Summary

- Builds: a composição nova em todas as telas dos grupos G3 (conta e entrada), G5 (lançamentos), G6 (cartões), G7 (perfil) e G8 (folhas), as 13 folhas na `Sheet` comum, os estados vazios com a gatinha e o tom novo, os ícones próprios no lugar do `lucide-react` (que sai do projeto) e as capturas da apresentação refeitas
- Touches: as telas de `src/app/(auth)/`, `src/app/(app)/` (menos o Painel e o `/admin`), `src/app/boas-vindas/`, `antes-de-comecar/`, `convite/`, `nova-senha/`, `auth/recuperar/`, as páginas legais, os componentes dessas telas em `src/ui-kit/`, as 13 folhas, `package.json`, `src/app/_landing/screens/` e `e2e/u4-screens/` (novo)
- Tests: cerca de 70 testes de componente novos ou atualizados, cerca de 12 de ponta a ponta novos (axe nos dois temas por grupo e movimento da folha) e a suíte de ponta a ponta inteira verde, só com seletores e textos de estado vazio atualizados

Fontes: `inception/units-generation/unit-of-work.md` (U4), `inception/requirements-analysis/requirements.md` (FR3.3, FR5.3, FR6.1 a FR6.5, FR7.1, FR7.2, FR9.1, FR13.1, FR13.2, NFR1, NFR2, NFR4, NFR6, NFR7), `inception/refined-mockups/` (`mockups.md`: grupos G3 e G5 a G8 e as telas "Entrar e criar conta", "Boas-vindas", "Lançamentos", "Registro rápido", "Estado vazio", "Perfil e tema"; `interaction-spec.md`: `Sheet`, `EmptyState`, `BrandMascot`, valores em dinheiro; `design-system-mapping.md`: escala nomeada e tabela de componentes), `aidlc/spaces/default/codekb/money-circle/component-inventory.md` (a lista das 13 folhas), o guia `docs/marca/README.md` (tom de voz) e os resumos da U1, da U3 e da U5.

Esta unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna nem variável de ambiente nova. O que as telas fazem não muda (FR6.4): mesmas rotas, mesmos dados, mesmas regras e mesmas mensagens de validação.

## Decisões para você conferir

Os documentos aprovados deixam estes pontos em aberto. O plano segue o que está aqui; se algum não servir, peça a mudança.

1. **Construída por grupo, na mesma branch.** Como prevê a nota da U4, a construção vai grupo a grupo (G8, G3, G5, G6, G7), e cada grupo termina com os seus testes passando antes do próximo. G8 vem primeiro porque as telas dos outros grupos abrem essas folhas.
2. **As folhas mudam de casca, não de conteúdo.** As 13 folhas (`QuickAdd`, `CardDialog`, `CardShareDialog`, `IncomeSourceForm`, `MonthIncomeDialog`, `OneOffIncomeForm`, `OrganizerSwitcher`, `StartingWealthForm`, `SavingsDialogs`, `BenefitsDialogs`, `InviteDialog`, `CategoryDialog` e o diálogo do `EditScreen`) passam a usar a `Sheet` da U3. Os títulos, campos, botões, mensagens e `data-testid` ficam. A camada segue a ordem de hoje: o que era `z-50` vira `stackLevel` 0, `z-[70]` vira 1 e `z-[90]` vira 2.
3. **O registro rápido fica com os mesmos campos à vista.** O mockup mostra uma linha "Hoje · Casa" que esconde a data e o organizador. Isso mudaria o fluxo (e os testes do teclado virtual), então a data e o organizador continuam à vista como hoje. Do mockup entram o valor grande, as categorias em pílula com ícone (a escolhida em damasco), "Mais opções" como link de texto e "Registrar" na largura toda.
4. **Estados vazios com a gatinha, mesma ação.** Cada lista vazia passa para o `EmptyState` com a gatinha cochilando, o título "Nada por aqui ainda." e uma frase no tom do guia, com a mesma ação de hoje e o mesmo `data-testid`. Na lista de lançamentos, a frase e a ação são as do mockup: "Que tal registrar o primeiro gasto?" e "Registrar gasto", que abre o mesmo registro rápido do (+). Dentro de folhas e de cards com valores (o vazio do `BalanceCard`, do seletor de organizador e das entradas do mês) a gatinha não aparece (FR3.3). As frases novas ficam listadas no resumo do código para você conferir.
5. **Um destaque por tela.** Em cada tela, só a ação principal usa `accent` (damasco). As outras ações viram `primary` (contorno) ou texto em `--accent-ink`. Os valores continuam na fonte de leitura, sem cor além de entrada e erro (FR6.2).
6. **O `lucide-react` sai.** Os ícones das 17 telas e componentes que ainda o usam passam para o `Icon` (seta para voltar, seta para baixo, mais, opções, feito e perfil já existem no conjunto). Depois disso, `npm uninstall lucide-react`, e um teste falha se o pacote voltar.
7. **Tema em três partes, mesmo controle.** No Perfil, o `ThemeSelector` vira o seletor de três partes do mockup, mas continua um grupo de opções (`radiogroup`) com Automático, Claro e Escuro, para o teclado e os testes de hoje continuarem valendo.
8. **Textos que mudam e textos que ficam.** Mudam só as boas-vindas ("Que bom ter você aqui!", com o texto de hoje), os títulos e frases dos estados vazios e o tom das mensagens da marca. Mensagens de validação, textos legais e rótulos de campo não mudam (FR13.2). Os testes de ponta a ponta que conferem uma frase de estado vazio antiga passam a conferir a nova; nenhum fluxo muda.
9. **O `/admin` e o Painel ficam como estão.** O `/admin` só herda tokens e fontes, e o Painel é da U1.

## Lições da U1 a U5 que valem aqui

- Nenhum valor que muda na hidratação entra em contexto compartilhado.
- O axe espera as animações terminarem antes de medir o contraste (`e2e/support/animations.ts`); toda verificação nova do axe usa esse auxiliar.
- A pose que os documentos chamam de `napping` se chama `sleeping` no código.
- Os comandos do Lighthouse usam `npx --yes @lhci/cli@0.16.1`, nunca `npx lhci`.

## Passos

A ordem segue o contrato de testes do time (test-after): cada grupo é implementado e, em seguida, testado. Não há camada de banco nem de acesso a dados nesta unidade.

- [x] **Step 1: Branch.** Continuar em `feature/brand-identity-rest` (PR #21 em rascunho). Os arquivos seus que estão sem commit na pasta ficam como estão.

- [x] **Step 2: Executor de testes.** Conferir que os comandos de `unit-test-instructions.md` rodam com o Vitest e o Playwright de hoje. Nenhuma dependência nova.

- [x] **Step 3: G8, folhas, implementar (FR6.5, FR9.1).** As 13 folhas da decisão 2 passam para a `Sheet`, com a ação principal no `footer`. O registro rápido segue a decisão 3. As confirmações e o diálogo de texto legal já saíram na U3 e só são conferidos.

- [x] **Step 4: G8, folhas, testar.** Atualizar os testes de componente das 13 folhas, sem apagar asserções que ainda valem: o título continua sendo o nome do diálogo, os campos e `data-testid` ficam, a ação principal fica no rodapé e as folhas empilhadas ficam acima das de baixo. Novo `e2e/u4-screens/sheets.spec.ts`:
  - o registro rápido entra com animação no movimento normal e sem animação com "reduzir movimento";
  - o axe passa no registro rápido aberto, nos dois temas;
  - a entrada avulsa, aberta de dentro das entradas do mês, fica por cima e fecha voltando o foco para quem a abriu.

- [x] **Step 5: G3, conta e entrada, implementar (FR6.1, FR7.1, FR13.1).**
  - `/entrar`, `/criar-conta`, `/recuperar-senha`, `/nova-senha`, `/auth/recuperar`, `/convite` e `/antes-de-comecar`: botão de tema no canto, o rosto da gatinha com 72 px, o nome e a frase da marca, os campos da U3, "Entrar" em damasco, "Entrar com Google" em contorno e "Esqueci minha senha" como texto em `--accent-ink`;
  - `/boas-vindas`: a gatinha brincando (`playing`), "Que bom ter você aqui!", o texto de hoje, "Configurar rendimentos" em damasco e "Fazer depois" como texto;
  - `/termos-de-uso` e `/politica-de-privacidade`: título em `type-title` e texto em `type-body`, sem mudar o conteúdo;
  - os ícones dessas telas no `Icon` (decisão 6).

- [x] **Step 6: G3, conta e entrada, testar.** Atualizar os testes de componente dessas telas (boas-vindas com a gatinha e os textos novos; os botões de entrar com a variante certa). Novo `e2e/u4-screens/account.spec.ts`: o axe passa em `/entrar`, `/criar-conta`, `/recuperar-senha`, `/boas-vindas` e numa página legal, nos dois temas, sem rolagem horizontal a 360 px.

- [x] **Step 7: G5, lançamentos, implementar (FR6.1 a FR6.3, FR7.1, FR7.2).**
  - `/inicio` (abas Lançamentos, Resumo e Divisão, com `/resumo` e `/divisao`), `/painel/gastos`, `/pendencias`, `/membros` e `/lancamentos/[id]`;
  - título da tela em `type-title`, seletor de organizador em pílula, abas com o sublinhado da U3 e lista agrupada por dia com o ícone da categoria num quadrado de `--muted`;
  - componentes: `BalanceCard` (`--card-hero`, valor em `type-amount-hero`, entradas em `--income` com "+"), `MonthlyBars` (barras cheias nas cores `--chart-*`), `SplitPanel`, `PendingList` e `OrganizerSwitcher`;
  - estados vazios da decisão 4 e esqueletos de carregamento no formato do conteúdo;
  - os ícones no `Icon`.

- [x] **Step 8: G5, lançamentos, testar.** Atualizar os testes de componente de `BalanceCard`, `MonthlyBars`, `SplitPanel`, `PendingList`, `OrganizerSwitcher`, `TransactionList` e das telas do grupo: um destaque por tela, entradas com "+", estados vazios com a gatinha e a mesma ação, "Registrar gasto" abrindo o registro rápido. Novo `e2e/u4-screens/transactions.spec.ts`: o axe passa em `/inicio` vazio e com lançamentos, `/resumo`, `/divisao`, `/pendencias` e `/membros`, nos dois temas, sem rolagem horizontal a 360 px.

- [x] **Step 9: G6, cartões, implementar (FR6.1, FR7.1).** `/cartoes` e `/cartoes/[cardId]/fatura`: mesma lista e mesmo card, total da fatura em `type-amount-hero` (`InvoiceSummary`), `InvoiceItems` e `CardList` no desenho novo, estados vazios da decisão 4 e os ícones no `Icon`.

- [x] **Step 10: G6, cartões, testar.** Atualizar os testes de `InvoiceSummary`, `InvoiceItems`, `CardList` e das duas telas. Novo `e2e/u4-screens/cards.spec.ts`: o axe passa em `/cartoes` vazio e com cartão, e na fatura, nos dois temas.

- [x] **Step 11: G7, perfil, implementar (FR6.1, FR7.1).**
  - `/perfil`: dados da pessoa num card, lista de itens num card com setas, o `ThemeSelector` da decisão 7 e "Sair" em contorno;
  - subpáginas (rendimentos, categorias, recorrentes, privacidade), `/investimentos` e `/vr-va`, com `IncomeSourceList` e `PolicyAcceptance` no desenho novo;
  - estados vazios da decisão 4 e os ícones no `Icon`.

- [x] **Step 12: G7, perfil, testar.** Atualizar os testes de `ThemeSelector`, `IncomeSourceList`, `PolicyAcceptance` e das telas do grupo (o seletor continua um `radiogroup` com as três opções e acompanha o botão de tema). Novo `e2e/u4-screens/profile.spec.ts`: o axe passa em `/perfil`, nas quatro subpáginas, em `/investimentos` e em `/vr-va`, nos dois temas.

- [x] **Step 13: Ícones, retirar o pacote (decisão 6).** `npm uninstall lucide-react`. Um teste de unidade novo (`src/ui-kit/Icon/no-lucide.test.ts`) falha se `lucide-react` aparecer no `package.json` ou em algum import de `src/`.

- [x] **Step 14: Capturas da apresentação (FR5.3).** `npm run shots:landing` com as telas prontas, e as quatro capturas de `src/app/_landing/screens/` entram no desenho final.

- [x] **Step 15: Conferência final.** `npx tsc --noEmit`, `npx eslint . --max-warnings=0`, `npx prettier --check .`, os comandos de `unit-test-instructions.md`, `npm run build` com `node scripts/check-font-budget.mjs`, a suíte de ponta a ponta inteira (`npx playwright test`) com o Supabase local e `graphify update .`.

## Rastreabilidade

| Requisito | Passos |
|---|---|
| FR3.3 | 7, 8 (sem a gatinha em blocos com valores) |
| FR5.3 | 14 |
| FR6.1 | 3, 5, 7, 9, 11 |
| FR6.2 | 5, 7, 9, 11 (decisão 5) |
| FR6.3 | 6, 8 (coluna de até 480 px, sem rolagem horizontal) |
| FR6.4 | 4, 6, 8, 10, 12, 15 (fluxos e mensagens iguais) |
| FR6.5 | 3, 4 |
| FR7.1 | 5, 7, 9, 11 |
| FR7.2 | 7, 9, 11 |
| FR9.1 | 3, 4 |
| FR13.1 | 5, 7, 9, 11 |
| FR13.2 | 5, 15 |
| NFR1 | 4, 6, 8, 10, 12 (axe) |
| NFR2 | 4, 6, 8, 10, 12 |
| NFR4 | 4 |
| NFR6 | 4, 6, 8, 10, 12, 13, 15 |
| NFR7 | 6, 8 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "bugfix",
  "test_strategy": "standard",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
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
  "input_sha256": "sha256:a51bb59af1d9d930c93d395275a577cce1985c4402a7a5761284bc2f8f4eb10f",
  "contract_sha256": "sha256:abaa193f0933f5f584ed48c5d48a258842c10152f0e5cbfdd9ec45ed13bed3e4"
}
```
