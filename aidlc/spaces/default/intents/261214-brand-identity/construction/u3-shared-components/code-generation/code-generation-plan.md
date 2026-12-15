# Plano de código: U3, componentes comuns e páginas de erro

## Summary

- Builds: a folha comum `Sheet`, os estados com a gatinha cochilando, o aviso com entrada e saída, os componentes comuns no desenho novo, a página "não encontrado", o erro geral e as regras de movimento (cards que assentam, toque nos botões, troca de tema), tudo desligado no movimento reduzido
- Touches: `src/ui-kit/` (`Sheet` novo, `States`, `Toast`, `Button`, `TextField`, `AmountField`, `OrganizerTabs`, `ConfirmDialog`, `CookieNotice`, `LegalDocumentDialog`), `src/ui-kit/tokens.css` e `src/app/globals.css` (camadas e movimento), `src/app/not-found.tsx` e `src/app/global-error.tsx` novos, os cards do Painel (só a animação) e `e2e/u3-shared/` novo
- Tests: cerca de 45 testes de componente novos ou atualizados e 6 de ponta a ponta novos (não encontrado, movimento normal e reduzido, axe nos dois temas), mais a suíte de ponta a ponta existente verde

Fontes: `inception/units-generation/unit-of-work.md` (U3), `inception/requirements-analysis/requirements.md` (FR4.3, FR6.5, FR7, FR8, FR9, FR13, NFR1, NFR2, NFR4, NFR6, NFR7), `inception/refined-mockups/` (`interaction-spec.md`: regras de movimento, `Sheet`, `BrandMascot`, `EmptyState`, aviso de cookies e camadas; `mockups.md`: "Estado vazio", "Página não encontrada", "Erro geral"; `design-system-mapping.md`: escala nomeada e componentes do UiKit) e os resumos da U1 e da U2.

Esta unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna nem variável de ambiente nova. Nenhuma tela troca de componente (isso é da U4); os componentes mudam de aparência sem mudar o contrato.

## Decisões para você conferir

Os documentos aprovados deixam estes pontos em aberto. O plano segue o que está aqui; se algum não servir, peça a mudança.

1. **A `Sheet` nasce aqui, as 13 folhas mudam na U4.** A U3 entrega o componente, com os testes, e nenhuma folha passa a usá-lo ainda (limite da U3). Por isso o teste de ponta a ponta do movimento abre uma confirmação (`ConfirmDialog`), que ganha a mesma entrada e saída da folha nesta unidade; a folha é conferida nos testes de componente e, na U4, também na ponta a ponta.
2. **Camadas com nome.** As camadas fixas passam a ser tokens com nome, na ordem do `interaction-spec.md` (de baixo para cima: barra, aviso de cookies, (+), aviso, folhas). A `Sheet` calcula a sua a partir de `stackLevel` (0, 1 ou 2), sem número escolhido à mão. Os componentes de hoje que usam `z-40` e `z-50` mudam para os tokens com os mesmos valores relativos, então nada muda de ordem na tela.
3. **Movimento reduzido de verdade.** A regra global de hoje só encurta as animações para 0,01 ms. Ela passa a desligar a animação e a transição (`animation: none`, `transition: none`), como pede o `interaction-spec.md` (o teste lê `animation-name: none`). As folhas e diálogos do Radix fecham na hora quando não há animação, então nada fica preso aberto.
4. **O saldo do Painel assenta sem sumir.** Os cards do Painel assentam ao abrir (até 5, 40 ms entre eles). O card do saldo é o LCP do Painel (lição da U1), então ele só sobe 8 px, sem começar transparente, para não atrasar a pintura. Os outros cards também mudam a opacidade.
5. **`EmptyState` aceita o uso de hoje.** O componente ganha `title`, `action` e `mascot` (padrão: com a gatinha), e o texto continua vindo como filho, então as cinco telas que já o usam continuam funcionando. Dentro dos blocos do Painel, que têm valores, a gatinha não aparece (`mascot={false}`, FR3.3). Os títulos e ações de cada lista vazia entram na U4, com os textos.
6. **`primary` vira contorno.** Como pede o `design-system-mapping.md`, o `Button` `primary` passa a ser contorno de 1,5 px na cor do texto, e o damasco continua só no `accent`. Isso muda a aparência de todos os botões `primary` do app de uma vez, sem mudar nenhum nome nem rota.
7. **Erros por rota mantêm as frases.** Os 12 `error.tsx` continuam com as mensagens de hoje ("Não foi possível carregar o painel." e as demais) e ganham só o desenho novo do `ErrorState`. A gatinha aparece no erro geral e no "não encontrado", não no erro de cada rota.
8. **Erro geral fora da ponta a ponta com axe.** Para o erro geral aparecer, o layout raiz precisa falhar, e isso só daria para forçar com uma rota de teste publicada junto. Em vez disso, o erro geral tem testes de componente (texto, botão, tema do aparelho, cores do arquivo da marca) e o axe roda no "não encontrado" nos dois temas. Isso cobre a NFR2 só em parte para o erro geral.

## Lições da U1 e da U2 que valem aqui

- Nenhum valor que muda na hidratação entra em contexto compartilhado (a sessão do "não encontrado" é lida no servidor).
- O LCP do Painel é o card do saldo, desenhado na primeira parte da página; a animação não pode escondê-lo.
- Os comandos do Lighthouse usam `npx --yes @lhci/cli@0.16.1`, nunca `npx lhci`.

## Passos

A ordem segue o contrato de testes do time (test-after): cada camada é implementada e, em seguida, testada. Não há camada de banco nem de acesso a dados nesta unidade.

- [x] **Step 1: Branch.** Continuar em `feature/brand-identity-rest` (a branch do resto da fatia, com o PR #20 em rascunho). Os arquivos seus que estão sem commit na pasta ficam como estão.

- [x] **Step 2: Executor de testes.** Conferir que os comandos de `unit-test-instructions.md` rodam com o Vitest e o Playwright de hoje. Nenhuma dependência nova (FR9.1: só CSS).

- [x] **Step 3: Movimento e camadas, implementar (FR9.1, FR9.2, NFR4).** Em `src/ui-kit/tokens.css` e `src/app/globals.css`:
  - as camadas com nome (decisão 2);
  - os `@keyframes` e utilitários da tabela do `interaction-spec.md`: folha e diálogo entram (240 ms, `cubic-bezier(.2,.8,.2,1)`) e saem (180 ms, `ease-in`), sobreposição em `opacity`, aviso aparece e some (200 ms), cards assentam (220 ms, até 5, 40 ms entre eles, variante só com `transform` para o saldo), toque em botão (120 ms, `scale(.97)`) e troca de tema (200 ms, `linear`, só `background-color` e `color` na raiz);
  - nada passa de 300 ms; só `transform`, `opacity` e as cores da troca de tema são animados;
  - movimento reduzido: sem animação e sem transição (decisão 3).

- [x] **Step 4: Movimento, testar.** Um teste de unidade que lê os dois arquivos de CSS e confere: nenhuma duração acima de 300 ms, só as propriedades permitidas nas animações e a regra do movimento reduzido presente.

- [x] **Step 5: `Sheet`, implementar (FR6.5, FR9.1).** `src/ui-kit/Sheet/Sheet.tsx`, sobre o `Dialog` do Radix, com a API do `interaction-spec.md` (`title`, `open`, `onOpenChange`, `footer`, `stackLevel`):
  - alça, título na Shantell (`--text-section` de folha, 22 px), "Fechar" com nome acessível, conteúdo rolável com `sheet-fit` e a ação embaixo;
  - no celular, folha inferior com cantos de 28 px em cima; a partir de 768 px, diálogo centralizado de até 480 px;
  - entrada e saída do passo 3; camada calculada por `stackLevel`;
  - Esc e toque fora fecham; o foco vai para o primeiro campo ao abrir e volta para quem abriu ao fechar.

- [x] **Step 6: `Sheet`, testar.** `Sheet.test.tsx`: título como nome do diálogo, fechar por botão e por Esc, foco no primeiro campo, `footer` presente, camada crescente com `stackLevel`, `stackLevel` fora de 0 a 2 tratado como o mais próximo, e uma folha sem campos com o foco no fechar.

- [x] **Step 7: Estados, aviso e componentes comuns, implementar (FR7.1, FR7.2, FR9.1, FR13.1).**
  - `States`: `EmptyState` com a `BrandMascot` `napping` (decorativa), título em `h2`, frase e ação (decisão 5); `ErrorState` no desenho novo, com a mesma API e os mesmos `data-testid`; `LoadingRows` nos cantos novos, sem pulsar no movimento reduzido.
  - `Toast`: entrada e saída de 200 ms, mantendo o texto na tela enquanto sai; mesmas props, `aria-live` e `data-testid`.
  - `Button`: `primary` em contorno (decisão 6) e o toque de 120 ms em todas as variantes.
  - `TextField` e `AmountField`: cantos de 14 px, borda de 1,5 px e foco de 2 px na cor do texto.
  - `OrganizerTabs`: sublinhado de 3 px em `--accent` na aba ativa.
  - `ConfirmDialog` e `LegalDocumentDialog`: cantos de `--radius-card`, título na Shantell e a entrada e saída do passo 3.
  - `CookieNotice`: cores e cantos novos, na camada do passo 2.
  - `TransactionRow` já saiu no desenho novo na U1: só conferir.
  - Painel: os cards assentam ao abrir (decisão 4); `mascot={false}` nos estados vazios dos blocos.

- [x] **Step 8: Estados, aviso e componentes comuns, testar.** Atualizar `States.test.tsx`, `Toast.test.tsx`, `Button.test.tsx`, `AmountField.test.tsx`, `ConfirmDialog.test.tsx`, `CookieNotice.test.tsx` e `LegalDocumentDialog.test.tsx`, e criar `TextField.test.tsx` e `OrganizerTabs.test.tsx`, sem apagar asserções que ainda valem:
  - `EmptyState`: a gatinha aparece escondida de leitores de tela, some com `mascot={false}`, o título é `h2` e o uso só com o texto continua funcionando;
  - `ErrorState`: "Tentar de novo" chama a função, e o código aparece quando existe;
  - `Toast`: aparece, some sozinho depois de 5 s e continua anunciado com educação;
  - `Button`: `primary` sem o damasco, `accent` com o damasco;
  - os blocos do Painel continuam com os seus testes passando, sem a gatinha.

- [x] **Step 9: "Não encontrado", implementar (FR8.1, FR4.3, FR13.1).** `src/app/not-found.tsx`:
  - a `BrandMascot` `curious`, o título "Essa página não existe." e o texto "Talvez ela tenha mudado de lugar. Vamos voltar para um caminho conhecido.";
  - a sessão é lida no servidor, como na página de `/admin`: com sessão, "Voltar para o Painel" (`/painel`); sem sessão, "Ir para o início" (`/`);
  - o botão de tema no canto superior direito;
  - status 404, e a mesma página para qualquer endereço, sem dizer se a rota existe; `/admin` para quem não é administrador cai nela;
  - `robots` sem indexar.

- [x] **Step 10: Erro geral, implementar (FR8.2, FR13.1).** `src/app/global-error.tsx`:
  - componente de cliente com o próprio `<html>` e `<body>`, o tema do aparelho (`prefers-color-scheme`), as cores lidas do arquivo de cores da marca (`src/ui-kit/brand/brand-colors.ts`) e a fonte do sistema;
  - a `BrandMascot` `face`, o título "Algo saiu do lugar.", o texto "Não foi culpa sua. Tente de novo em instantes." e o botão "Tentar de novo", que chama a função de nova tentativa do Next desta versão;
  - só o código opaco (`digest`) aparece, nunca a mensagem do erro.

- [x] **Step 11: Páginas de erro, testar.** `src/app/not-found.test.tsx` e `src/app/global-error.test.tsx`: os textos e o desenho; as duas voltas pela sessão (com sessão, sem sessão e com falha ao ler a sessão, que leva ao início); "Tentar de novo" chama a função; o erro geral não mostra a mensagem do erro e tem as duas paletas no CSS próprio; a varredura de cor fixa e de nome da gatinha da U1 continua passando com os arquivos novos.

- [x] **Step 12: Ponta a ponta, testar (FR8.1, FR9.1, FR9.2, NFR2, NFR4).** Em `e2e/u3-shared/` (novo):
  - `not-found.spec.ts`: um endereço que não existe responde 404 com a página nova; sem sessão leva a `/`, com sessão leva a `/painel`; o botão de tema troca o tema; axe sem violações nos dois temas;
  - `motion.spec.ts`: com movimento normal, a confirmação aberta tem `animation-name` diferente de `none`; com "reduzir movimento", é `none`, e a troca de tema não tem transição;
  - `e2e/admin/admin.spec.ts` continua passando sem mudança (404 para conta comum).

- [x] **Step 13: Conferência final.** `npx tsc --noEmit`, `npx eslint . --max-warnings=0`, `npx prettier --check .`, os comandos de `unit-test-instructions.md`, `npm run build` com `node scripts/check-font-budget.mjs` e `graphify update .`. A suíte de ponta a ponta inteira, que confere que nenhuma tela quebrou com o novo `primary`, roda no CI do PR #20.

## Rastreabilidade

| Requisito | Passos |
|---|---|
| FR4.3 (botão de tema no "não encontrado") | 9, 12 |
| FR6.5 | 5, 6 |
| FR7.1 | 7, 8 |
| FR7.2 | 7, 8 |
| FR8.1 | 9, 11, 12 |
| FR8.2 | 10, 11 |
| FR9.1 | 3, 4, 5, 7, 12 |
| FR9.2 | 3, 4, 12 |
| FR13.1 | 7, 9, 10 |
| NFR1 | 7 (só tokens da U1), 12 (axe) |
| NFR2 | 12 (decisão 8) |
| NFR4 | 3, 4, 12 |
| NFR5 | 13 (`security-headers.test.ts` sem mudança) |
| NFR6 | 8, 11, 12, 13 |
| NFR7 | 5, 12 |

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
