# Plano de código: U2, apresentação

## Summary

- Builds: a página `/` no desenho Aconchego, com primeiro bloco com a gatinha deitadinha, faixa da divisão justa com o simulador, recursos com ícones próprios, textos no tom novo e capturas refeitas
- Touches: `src/app/_landing/` (página, cabeçalho, textos, simulador, capturas), `src/app/layout.tsx` ou `src/app/page.tsx` (título e descrição), `e2e/landing/` e `e2e/screenshots/landing-screens.spec.ts`
- Tests: cerca de 20 testes de componente e de conteúdo novos ou atualizados e 4 de ponta a ponta novos ou atualizados, mais o Lighthouse da apresentação

Fontes: `inception/units-generation/unit-of-work.md` (U2), `inception/requirements-analysis/requirements.md` (FR5, FR9.1, FR13, NFR1 a NFR7), `inception/refined-mockups/` (`mockups.md`, "Apresentação" e "Comportamento por largura"; `interaction-spec.md`, botão de tema e pose `lying`; `design-system-mapping.md`, `--text-display`; `accessibility-checklist.md`), o plano e o resumo da U1.

Esta unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna nem variável de ambiente nova. As rotas dos botões e os textos legais não mudam.

## Decisões para você conferir

Os documentos aprovados deixam estes pontos em aberto. O plano segue o que está aqui; se algum não servir, peça a mudança.

1. **Branch.** O PR #19 (a fatia fina) ainda não entrou em `develop`. Para não misturar esta unidade com ele, a U2 e as seguintes ficam em `feature/brand-identity-rest`, criada a partir de `feature/brand-foundation`. Depois do merge do #19, o pull request dessa branch para `develop` traz só o resto da fatia, como pede a regra do time.
2. **Mensagem principal.** O título passa a ser o do mockup, "Seu dinheiro em ordem. Sozinho ou junto." (FR5.2). O título e a descrição da página (aba do navegador, busca e imagem de compartilhamento) acompanham a mensagem ampla e continuam dizendo da divisão pela renda, de grátis no lançamento e dos dados no Brasil. O título de hoje, "As contas da casa, divididas do jeito justo", vira o título da faixa da divisão justa.
3. **O simulador sai do primeiro bloco.** No mockup ele fica na faixa em areia logo abaixo do primeiro bloco, com o rótulo "Exemplo". No computador, o primeiro bloco fica com o texto à esquerda e a gatinha numa mancha de areia à direita (cerca de 40% da largura); a faixa fica com o texto ao lado do simulador a partir de 768 px.
4. **Recursos e capturas.** Os três recursos de hoje (registro rápido, divisão pela renda, fatura do cartão da casa) viram uma seção de três colunas, cada uma com o ícone próprio, o título e o texto. As capturas continuam, porque o produto real é o protagonista (FR5.1): cada coluna mostra a sua no celular desenhado, e o "E mais" segue com a captura do Painel. Ícones: `plus` (registro rápido), `income` (divisão pela renda) e `cards` (fatura).
5. **Capturas só no tema claro.** Nenhum bloco mostra os dois temas lado a lado, então as capturas saem no tema claro (FR5.3 pede os dois "quando o bloco os mostrar"). Das quatro, só a do Painel já sai no desenho final; as outras três a U4 refaz.
6. **Tom de voz.** Mudam os textos de apresentação: primeiro bloco, faixa da divisão, recursos, "E mais", fechamento e rodapé. As perguntas frequentes, os compromissos de privacidade e os links legais ficam com o texto de hoje, como pede o mockup (FR5.5, FR13.2). A gatinha não tem nome em nenhum texto.
7. **Uma cor de destaque por bloco.** O damasco fica só nos botões de criar conta. O destaque do título deixa de ser uma palavra colorida e passa a ser só a fonte à mão.

## Lição da U1 que vale aqui

O primeiro bloco é desenhado no servidor, já na primeira parte da página, e o título é o maior elemento da tela (é ele o LCP). A gatinha é um SVG no próprio HTML, sem imagem externa e sem script. Nenhum valor que muda na hidratação entra em contexto compartilhado. O simulador continua sendo o único componente de cliente da página.

## Passos

A ordem segue o contrato de testes do time (test-after): cada camada é implementada e, em seguida, testada. Não há camada de banco nem de acesso a dados nesta unidade.

- [x] **Step 1: Branch.** Criar `feature/brand-identity-rest` a partir de `feature/brand-foundation` (decisão 1). Os arquivos seus que estão sem commit na pasta ficam como estão.

- [x] **Step 2: Executor de testes.** Conferir que os comandos de `unit-test-instructions.md` rodam com o Vitest e o Playwright de hoje. Nenhuma dependência nova.

- [x] **Step 3: Textos, implementar (FR5.2, FR5.5, FR5.6, FR13.1).** Em `src/app/_landing/landing-content.ts`:
  - `LANDING_HERO` novo: título em duas frases, texto de apoio, as duas garantias ("Grátis durante o lançamento", "Dados guardados no Brasil");
  - `LANDING_SPLIT_BAND` novo: título, texto e o rótulo "Exemplo" da faixa da divisão justa (decisão 2 e 3);
  - `LANDING_FEATURES` no lugar de `LANDING_SHOWCASE`: os três recursos com ícone, título, texto e captura (decisão 4);
  - `LANDING_META`, `LANDING_MORE`, `LANDING_CLOSING` e `LANDING_FOOTER` no tom novo; `LANDING_CTA.signup` continua "Criar conta grátis";
  - `LANDING_FAQ`, `LANDING_PRIVACY` e `LANDING_LINKS` sem mudança (decisão 6).

- [x] **Step 4: Textos, testar.** `src/app/_landing/landing-content.test.ts` (novo): as rotas e os rótulos dos botões são os de hoje; as garantias publicadas estão presentes; cada recurso tem um ícone que existe em `Icon`; os valores do simulador são inteiros em centavos; nenhum texto tem as cores, a fonte ou o tom antigos que a U1 proibiu (reaproveita a varredura de `brand-rules.test.ts`).

- [x] **Step 5: Página, implementar (FR5.1, FR5.4, FR5.5, FR5.6, FR9.1, NFR7).** Em `src/app/_landing/LandingPage.tsx` e `LandingHeader.tsx`:
  - **Cabeçalho:** assinatura, "Entrar", "Criar conta grátis" e o botão de tema (44 px no computador). Correção do espaço em "Criar conta grátis" (FR5.6). No celular, só a assinatura e o tema, como na U1.
  - **Primeiro bloco:** título em `--text-display` na Shantell, texto de apoio, as duas ações e as duas garantias; a `BrandMascot` na pose `lying`, decorativa, numa mancha de areia (`--muted`) à direita a partir de 1024 px e abaixo do texto no celular. O rabo mexe só com `prefers-reduced-motion: no-preference` (a `BrandMascot` já faz isso).
  - **Faixa da divisão justa:** fundo em areia, de borda a borda, com o título, o texto e o `SplitSimulator` ao lado a partir de 768 px.
  - **Recursos:** três colunas a partir de 1024 px, uma coluna no celular; cada uma com `Icon` num quadrado de areia, título, texto e a captura.
  - **"E mais", privacidade, perguntas frequentes, fechamento e rodapé:** mesma ordem e mesmos links de hoje, no desenho novo. A seção de privacidade troca o fundo invertido pelo card (`--card`), para ficar com uma cor de destaque por bloco.
  - Larguras do mockup: uma coluna de 360 a 767 px, uma coluna mais larga com o simulador ao lado de 768 a 1023 px, duas colunas a partir de 1024 px. Sem rolagem horizontal de 360 a 1920 px.
  - `data-testid` nos novos blocos e ações (`landing-hero-mascot`, `landing-split-band`, `landing-features`, `landing-feature-<id>`), mantendo os de hoje que os testes usam.

- [x] **Step 6: Simulador, implementar (FR5.2).** `src/app/_landing/SplitSimulator.tsx`: o rótulo "Exemplo" e o card sobre a areia; mesma conta, mesmos campos, mesmas mensagens e o mesmo `aria-live`. Nenhuma mudança em `split-simulation.ts`.

- [x] **Step 7: Página e simulador, testar.** Atualizar `LandingPage.test.tsx` e `SplitSimulator.test.tsx` (sem apagar asserções que ainda valem):
  - o título novo é o único `h1`;
  - "Criar conta grátis" tem o espaço, no cabeçalho e no primeiro bloco (regressão da FR5.6);
  - as ações vão para `/criar-conta` e `/entrar`, e os links legais para as rotas de hoje (FR5.5);
  - a gatinha está na pose `lying`, escondida de leitores de tela, e não há texto com nome dela;
  - a faixa tem o simulador e o rótulo "Exemplo";
  - os três recursos têm ícone, título, texto e captura com descrição;
  - casos de borda: e-mail de contato ausente, simulador com conta vazia e com renda ausente.

- [x] **Step 8: Título e descrição da página, implementar e testar (FR5.2, FR11.1).** Onde a página `/` monta o `metadata` (`src/app/page.tsx` ou `src/app/layout.tsx`) e a `opengraph-image.tsx` leem `LANDING_META`: só os textos mudam. Atualizar o teste de ponta a ponta de título, descrição e imagem de compartilhamento.

- [x] **Step 9: Ponta a ponta, testar (FR5.1, FR5.4, FR9.1, NFR2, NFR4, NFR7).** Em `e2e/landing/landing.spec.ts`:
  - o título novo e as ações levam às mesmas rotas;
  - a 1280 px a gatinha fica à direita do título, e a faixa mostra o texto ao lado do simulador; a 360 px tudo em uma coluna;
  - sem rolagem horizontal em 360, 1280 e 1920 px;
  - com "reduzir movimento", a gatinha fica parada;
  - axe sem violações nos dois temas;
  - as capturas carregam, com descrição.
  `e2e/landing/cookie-notice.spec.ts` continua passando sem mudança de fluxo.

- [x] **Step 10: Capturas, refazer (FR5.3).** Ajustar `e2e/screenshots/landing-screens.spec.ts` só se o Painel novo pedir outro seletor de espera, e rodar `npm run shots:landing` com o Supabase local de pé. As quatro imagens de `src/app/_landing/screens/` são substituídas; conferir que nenhuma mostra dado real (só o casal fictício).

- [x] **Step 11: Lighthouse da apresentação, medir (NFR3).** Com o build de produção local, rodar o Lighthouse com `lighthouserc.landing.json` (3 medidas, mediana) contra `http://localhost:3000/` e confirmar desempenho, acessibilidade, boas práticas e SEO de pelo menos 0,9. O limite e o número de medidas não mudam.

- [x] **Step 12: Conferência final.** `npx tsc --noEmit`, `npx eslint . --max-warnings=0`, `npx prettier --check .`, `node scripts/check-font-budget.mjs` sobre o build, os comandos de `unit-test-instructions.md` e `graphify update .`.

## Rastreabilidade

| Requisito | Passos |
|---|---|
| FR5.1 | 5, 7, 9 |
| FR5.2 | 3, 5, 6, 8 |
| FR5.3 | 10 |
| FR5.4 | 5, 9 |
| FR5.5 | 3, 4, 5, 7 |
| FR5.6 | 3, 5, 7 |
| FR9.1 (gatinha na apresentação) | 5, 9 |
| FR11.1 (imagem de compartilhamento) | 8 |
| FR13.1 | 3, 4 |
| NFR1 | 5 (só tokens da U1), 9 (axe) |
| NFR2 | 9 |
| NFR3 | 11, 12 |
| NFR4 | 9 |
| NFR5 | 12 (`security-headers.test.ts` sem mudança) |
| NFR6 | 4, 7, 9, 12 |
| NFR7 | 5, 9 |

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
