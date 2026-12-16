# Plano de código: U1, base da marca e botão de tema (fatia fina)

## Summary

- Builds: a nova identidade Aconchego (cores, fontes, gatinha, ícones, logotipo), o botão de tema em todas as telas e o Painel redesenhado
- Touches: `src/ui-kit/` (tokens, marca, ícones, tema, componentes do Painel), `src/app/` (layout, ícones, imagem de compartilhamento, cabeçalhos das telas, Painel) e `e2e/u1-brand/`
- Tests: cerca de 50 testes novos de unidade e componente e 9 de ponta a ponta, mais os testes da identidade antiga atualizados

Fontes: `inception/units-generation/unit-of-work.md` (U1), `inception/requirements-analysis/requirements.md`, `inception/refined-mockups/` (`design-system-mapping.md`, `interaction-spec.md`, `mockups.md`, `mockups-aconchego.html`, `accessibility-checklist.md`).

Esta unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna nem variável de ambiente nova.

## Decisões para você conferir

Os documentos aprovados deixam estes pontos em aberto ou se contradizem. O plano segue o que está aqui. Se algum não servir, peça a mudança antes de aprovar.

1. **Número grande do Painel.** O mockup diz "Sobra do mês", com entradas menos saídas. O Painel de hoje mostra o saldo final, que também conta o saldo anterior, as aplicações e os resgates. Como os dados não mudam (FR6.4), o número grande é o **Saldo final** de hoje, e o título continua "Saldo do mês". As linhas que formam o saldo continuam no card, abaixo dele.
2. **Borda dos campos.** O mapa pede uma borda quase transparente (12%), que não chega ao contraste de 3:1 do NFR1. As divisórias ficam como no mapa (`--border`), e a borda dos campos (`--input`) usa uma cor sólida da mesma família: `#8C7A6C` no claro e `#7A746E` no escuro.
3. **Damasco escuro sobre areia.** Esse par dá 4,498:1, um fio abaixo de 4,5:1. Por isso, texto em `--accent-ink` só aparece sobre o fundo ou sobre card, nunca sobre areia. O teste de contraste registra essa regra.
4. **Falha ao guardar o tema.** A especificação diz que o tema volta ao anterior e, ao mesmo tempo, que "vale só nesta visita". Fica o comportamento de hoje: volta ao anterior, com o aviso "Não foi possível guardar o tema. Tente de novo."
5. **Cabeçalho da apresentação no celular.** Com o botão de tema, "Entrar" e "Criar conta" não cabem em 360 px. Abaixo de 640 px, o cabeçalho fica só com a assinatura e o botão de tema, como no mockup. As duas ações já estão no primeiro bloco da página. O resto da apresentação é da U2.
6. **Papel da cor `--accent`.** Hoje ela é o fundo claro de avisos e de itens sob o mouse. Na identidade nova, ela é o damasco dos botões. Todo uso antigo de `bg-accent` passa para areia ou cinza (`--muted`, `--secondary`). Sem isso, esses lugares ficariam laranja.

## O que do Painel sai pronto aqui e o que fica para depois

Isto responde ao apontamento principal da revisão das unidades (R-01), que pedia para deixar claro quem faz cada componente.

| Parte do Painel | U1 | Depois |
|---|---|---|
| `PersonBalanceCard`, `CategoryBars`, `MyShareList`, `MonthNav`, `BottomNav`, `CardList`, blocos, botão (+) | desenho novo completo | — |
| `BlockErrorBoundary` e esqueletos dos blocos | desenho novo completo | — |
| `Button` | variante `accent`, formato em pílula, sem `gold` | U3: `primary` de contorno e o efeito do toque |
| `TransactionRow` | ícone próprio no quadrado de areia e cantos novos | U3: marcas e o resto do desenho |
| `EmptyState` dentro dos blocos | só a frase, sem gatinha (FR3.3) | U3: versão com a gatinha, para as listas |
| `Toast`, `ErrorState`, `painel/error.tsx` | cores e fontes novas, por herança | U3: desenho e movimento |
| Folhas abertas pelo Painel | cores e fontes novas, por herança | U4 |

**Movimento (R-03):** nenhuma tela ganha animação nova na U1. A troca de tema é instantânea, e a transição de cor, os cards que assentam e as folhas são da U3. As animações da gatinha são escritas aqui, só dentro de `prefers-reduced-motion: no-preference`, e aparecem nas telas a partir da U2.

**Ponto de corte (R-02):** os passos 1 a 12 já formam um conjunto publicável: cores, fontes, marca e botão de tema, com o Painel de hoje nas cores novas. Se o Painel atrasar, a fatia pode ser dividida ali, e só você decide isso.

## Passos

A ordem segue o contrato de testes do time: cada camada é implementada e, em seguida, testada. Não há camada de banco nem de acesso a dados nesta unidade.

- [x] **Step 1: Branch.** Criar `feature/brand-foundation` a partir de `origin/develop`. Os arquivos seus que estão sem commit na pasta ficam como estão.

- [x] **Step 2: Executor de testes.** Conferir que o Vitest e o Playwright de hoje rodam os comandos de `unit-test-instructions.md`. Nenhuma dependência nova.

- [x] **Step 3: Cores e escala, implementar (FR1.1 a FR1.5).**
  - `src/ui-kit/tokens.css`: primitivas e tokens semânticos dos dois temas, conforme `design-system-mapping.md` e as decisões 2, 3 e 6. Entram `--accent-ink` e `--overlay`. Saem `--graphite-*`, `--coral-*`, `--gold*` e `--ivory-100`.
  - Escala nomeada: textos (`--text-display` a `--text-caption`), cantos (14, 20, 28 e 999 px), espaços e durações de movimento, ligados ao tema do Tailwind em `src/app/globals.css`.
  - `src/ui-kit/brand/brand-colors.ts`: as cores da marca para quem não lê CSS (cor da barra do navegador, imagem de compartilhamento, desenhos, email e, na U3, o erro geral).

- [x] **Step 4: Troca dos usos antigos em `src/`, implementar (FR1.3, FR1.4).** Sem mudar a composição das telas:
  - `bg-accent` e `text-accent-foreground` neutros viram `bg-muted` ou `bg-secondary`, com o texto correspondente (decisão 6);
  - `cta` vira `accent` e a variante `gold` sai do `Button`, que passa a ser em pílula;
  - valores negativos passam de `text-gold-ink` para `text-destructive`; os outros usos de `gold` viram `accent` ou `accent-ink` (apresentação e simulador);
  - os 15 fundos `bg-black/40` viram `bg-overlay`;
  - o celular desenhado na apresentação usa tokens, e o email de convite usa `brand-colors.ts` (o redesenho do email é da U5).

- [x] **Step 5: Cores e regras da marca, testes.**
  - `src/ui-kit/tokens.test.ts`: valores novos dos dois temas, tabela de contraste inteira de `accessibility-checklist.md`, blocos escuros iguais e a regra da decisão 3.
  - `src/ui-kit/brand/brand-rules.test.ts`:
    - nenhuma cor fixa em `src/` fora de `tokens.css`, `brand-colors.ts`, `icon.svg` e arquivos de teste (`#rgb`, `#rrggbb`, `rgb(`, `rgba(`, `bg-black/`, `bg-white/`, `ring-black/`, `ring-white/`);
    - nenhuma cor das identidades antigas (grafite, coral, esmeralda, dourado) em `src/`;
    - `brand-colors.ts` igual às primitivas de `tokens.css`;
    - o nome da gatinha fora de `src/`, `public/`, `supabase/templates/` e `docs/marca/`, inclusive em nomes de arquivo. O termo é montado em partes, para o próprio teste não contê-lo (FR3.2);
    - cada varredura também é provada com um texto que precisa falhar.
  - `src/ui-kit/Button/Button.test.tsx` (novo), `States.test.tsx`, `invitation-mailer.test.ts`, `LandingPage.test.tsx` e os testes dos blocos: atualizados para as cores novas, sem apagar conferências (NFR6).

- [x] **Step 6: Fontes, implementar (FR2.1 a FR2.3, NFR3, NFR5, NFR8).**
  - `src/app/layout.tsx` e `globals.css`: Shantell Sans e Atkinson Hyperlegible Next por `next/font/google`, só alfabeto latino, `swap`. Fraunces e Inter saem.
  - Todo valor em dinheiro continua com `tabular-nums` e na fonte de leitura. Os que hoje usam a fonte de títulos passam para ela.
  - `docs/marca/fontes/`: as licenças OFL das duas famílias e um arquivo da Shantell Sans em peso 800, usado só para gerar imagens no build. Ele não vai para o navegador.
  - `scripts/check-font-budget.mjs`: soma as fontes pré-carregadas do build e falha acima de 120 KB. Entra no `npm run verify`, depois do passo de ponta a ponta, que já gera o build. Se a versão variável passar do limite, entram só os pesos do mapa.

- [x] **Step 7: Fontes, testes.** `scripts/check-font-budget.test.mjs` (abaixo, acima, sem build e sem fontes) e, em `brand-rules.test.ts`, a ausência de Fraunces e Inter e a presença das licenças. `security-headers.test.ts` continua passando sem mudança.

- [x] **Step 8: Gatinha, ícones e logotipo, implementar (FR3.1, FR3.3, FR3.4, FR11.1).**
  - `src/ui-kit/brand/mascot-art.ts`: as seis poses como dados, tiradas dos desenhos aprovados em `mockups-aconchego.html`. É o arquivo-fonte único do símbolo.
  - `src/ui-kit/BrandMascot/BrandMascot.tsx`: desenha a pose, sempre `aria-hidden`, com `animated` e as animações em CSS.
  - `src/ui-kit/Icon/`: os 28 ícones próprios, em `currentColor`.
  - `BrandLockup`: rosto da gatinha e "orçabeto" em minúsculas.
  - `src/app/icon.svg` gerado do arquivo-fonte por `scripts/brand-icon.mjs`; `src/app/apple-icon.tsx` (180 px) e `src/app/icon1.tsx` (512 px), com o rosto sobre damasco; `src/app/opengraph-image.tsx` em creme, com a assinatura e a gatinha deitadinha. Os textos da imagem ficam os de hoje.
  - Troca do `lucide-react` na barra inferior, nas categorias, no Painel, em `MonthNav` e em `MyShareList`. As outras telas trocam na U4.

- [x] **Step 9: Gatinha, ícones e logotipo, testes.**
  - `BrandMascot.test.tsx`: cada pose desenha, é decorativa, respeita `animated={false}`, e as animações só existem em `prefers-reduced-motion: no-preference`.
  - `Icon.test.tsx`: os 28 nomes, `aria-hidden`, as 14 categorias e a reserva "Outros" para categoria desconhecida.
  - `AppShell.test.tsx`: nome em texto e símbolo decorativo.
  - `brand-rules.test.ts`: `icon.svg` igual ao gerado do arquivo-fonte.

- [x] **Step 10: Botão de tema, implementar (FR4.1 a FR4.6, NFR9).**
  - `src/ui-kit/Theme/ThemeProvider.tsx`: uma escolha só para a página inteira, iniciada pelo cookie no servidor. Aplica a classe em `<html>` e a cor da barra do navegador na hora, grava pela ação de hoje e desfaz se falhar. Dois toques seguidos não deixam uma resposta atrasada vencer a mais nova.
  - `src/ui-kit/ThemeToggle/ThemeToggle.tsx`: sol ou lua, nome com a ação, 44 px de toque e foco de 3 px que fica no botão depois da troca. Em "Automático", segue o aparelho. Sem JavaScript, é um formulário que envia para o servidor.
  - `src/app/(app)/perfil/account-actions.ts`: a entrada em formulário, que reusa `handleSetTheme` com a mesma conferência de origem e de valor. Não precisa de sessão, como hoje, porque a escolha fica só no cookie do aparelho.
  - `ThemeSelector` passa a ler a mesma escolha. O desenho em três partes vem com o Perfil, na U4.
  - `generateViewport` em `layout.tsx`: a cor da barra segue o tema escolhido.
  - Lugares: topo de todas as telas de `(app)`, inclusive a fatura, `/lancamentos/[id]` e `/admin`; canto superior direito, por um espaço novo do `AppShell`, em entrar, criar conta, senhas, convite, antes de começar, boas-vindas e textos legais; cabeçalho da apresentação (decisão 5).

- [x] **Step 11: Botão de tema, testes de componente.** `ThemeToggle.test.tsx`, `ThemeProvider.test.tsx`, `ThemeSelector.test.tsx`, `AccountItems.test.tsx` e `account-handlers.test.ts`: nome e troca nos dois temas, "Automático" no aparelho claro e no escuro, sincronia com o Perfil, cor da barra, falha ao gravar, toques seguidos, origem de fora recusada e valor inválido recusado.

- [x] **Step 12: Botão de tema, ponta a ponta** (`e2e/u1-brand/theme.spec.ts`):
  - trocar, recarregar e continuar no tema, com a classe já no HTML do servidor (NFR9);
  - "Automático" com o aparelho escuro;
  - sincronia com o seletor do Perfil;
  - uso só com o teclado;
  - sem JavaScript;
  - presença do botão nas telas públicas e nas do app;
  - sem rolagem horizontal a 360 px.

- [x] **Step 13: Painel, implementar (FR6.1, FR6.2, FR6.3, G4).**
  - Topo: assinatura pequena, botão de tema e o atalho do Perfil com a inicial da pessoa (o nome acessível continua "Perfil").
  - Mês entre as setas, na letra à mão.
  - Card de destaque em areia, ou cinza no escuro, com o Saldo final grande, entradas em sálvia com "+", a parte nas saídas e as demais linhas (decisão 1). Todos os estados de hoje continuam: carregando, erro, começar, informar patrimônio, saldo que começa depois, parcial e negativo.
  - Blocos em cards, com título na letra à mão, gráficos nas cores novas e a frase de cada barra como hoje.
  - Barra inferior com ícones próprios e pílula no destino ativo. O (+) é o único elemento em damasco da tela.
  - O Painel continua sem a gatinha nos blocos; ela aparece só no símbolo da assinatura. A leitura dos dados e os `data-testid` não mudam.

- [x] **Step 14: Painel, testes.** Atualizar `PersonBalanceCard`, `CategoryBars`, `MyShareList`, `MonthNav`, `BottomNav`, `BlockErrorBoundary`, `TransactionRow`, `PanelQuickAdd` e os testes dos blocos. Novo `e2e/u1-brand/panel.spec.ts`: Painel com dados e vazio no axe, nos dois temas, e um único destaque em damasco. O `e2e/homologacao/entrega.spec.ts` passa a conferir o botão de tema no Painel publicado.

- [x] **Step 15: Ambiente e build.** Rodar tipos, lint, formatação e `next build`, e conferir o orçamento de fontes. Nenhuma variável nova e nenhuma origem nova na política de segurança.

- [x] **Step 16: Documentação e rastreabilidade.** Atualizar os comentários que citam "Grafite e coral", rodar `graphify update .` e entregar os dados para `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Rastreabilidade

Esta intenção não tem histórias de usuário; cada passo aponta para os requisitos.

| Requisito | Passos |
|---|---|
| FR1.1 a FR1.5 | 3, 4, 5 |
| FR2.1 a FR2.3 | 6, 7 |
| FR3.1 a FR3.4 | 5, 8, 9 |
| FR4.1 a FR4.6 | 10, 11, 12 |
| FR6.1, FR6.2 (Painel), FR6.3 | 13, 14 |
| FR9.1 (parte: animações da gatinha) | 8, 9 |
| FR11.1 (imagem de compartilhamento) | 8, 9 |
| NFR1 | 3, 5 |
| NFR2 | 14 |
| NFR3 | 6, 7, 15 |
| NFR4 (parte) | 8, 9 |
| NFR5 | 6, 7, 15 |
| NFR6 | 5, 7, 14 |
| NFR7 | 12 |
| NFR8 | 6, 7 |
| NFR9 | 10, 12 |

## Arquivos seus que este plano muda

Só os que o trabalho exige: `scripts/verify.mjs` (um passo a mais) e o código citado acima. O `README`, a pasta `design-system/`, `melhorias.txt`, `Orçabeto.zip`, `scripts/seed-demo.mjs` e as imagens soltas ficam como estão.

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
