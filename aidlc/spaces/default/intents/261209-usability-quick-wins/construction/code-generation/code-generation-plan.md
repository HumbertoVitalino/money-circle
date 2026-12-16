# Plano de código — Pacote de usabilidade (valor rápido)

## Summary

- Builds: aviso de compra no cartão com "Ver fatura", barra de navegação fixa, "+" no painel, boas-vindas para quem chega, ajuda do "Registrar", chip de cartão e valor real dos gastos fora da parte da pessoa
- Touches: `src/ui-kit/QuickAdd/`, `src/ui-kit/Toast/`, `src/ui-kit/BottomNav/` (novo), `src/app/(app)/layout.tsx`, `src/app/(app)/inicio/HomeScreen.tsx`, `src/app/(app)/painel/`, `src/app/boas-vindas/WelcomeScreen.tsx`, `src/app/globals.css`, `src/app/_server/ledger-use-cases.ts` e os e2e citados em NFR4
- Tests: 7 arquivos de teste de unidade e componente (Vitest) novos ou ampliados, 1 teste de handler, 1 e2e novo e 3 e2e atualizados (Playwright com axe)

## Contexto

- Requisitos: `aidlc/spaces/default/intents/261209-usability-quick-wins/inception/requirements-analysis/requirements.md` (FR1 a FR7, NFR1 a NFR4).
- Trabalho sem Unidades (escopo `express`): uma só iteração, registros em `construction/code-generation/`.
- Produto existente (brownfield): os arquivos são mudados no lugar, sem cópias. Nenhuma migração, nenhuma função SQL e nenhuma regra de dinheiro mudam (NFR3). Nenhum elemento de dados novo: as duas lembranças por aparelho (último cartão, último organizador) ficam no `localStorage` do navegador.
- Textos da interface em pt-BR; código, identificadores e comentários em inglês. `data-testid` em todo elemento interativo novo.

## Decisões do desenvolvedor (para você conferir)

- **Último organizador em que a pessoa lançou (FR3.2)** é lembrado no aparelho, junto com o último cartão (FR6.2), ao registrar pelo formulário (Início ou Painel). Sem lembrança, ou se o organizador lembrado não estiver mais na lista dela, o formulário do painel abre no Pessoal. Guardar no servidor pediria uma consulta nova; o aparelho basta para o uso solo ou a dois, como já decidido para o cartão.
- **Pendências** (`/pendencias`) mostra a barra sem nenhum destino marcado: a tela não é de nenhum dos quatro destinos.
- **"Ver fatura"** fica no mesmo aviso, ao lado de "Desfazer"; o aviso de compra no cartão fica 8 s na tela (em vez de 5 s), para dar tempo de escolher entre os dois.

## Passos

### Passo 1 — Branch e verificação do executor de testes
- [ ] Criar a branch curta `feature/usability-quick-wins` a partir do ponto atual, sem mexer na árvore de trabalho: `git switch -c feature/usability-quick-wins` (os arquivos não commitados de outros trabalhos ficam como estão; nada é commitado nesta etapa).
- [ ] Confirmar que o comando de unidade roda antes do primeiro teste: `npx vitest run --project unit src/ui-kit/Toast` (Vitest e a configuração de `vitest.config.ts` já existem; nada a instalar).

### Passo 2 — Lógica: aviso de compra no cartão (FR1.1, FR1.3)
- [ ] Novo módulo puro `src/app/(app)/recorded-toast.ts`: `recordedToastOf({ card })` devolve `{ message, invoiceHref }`.
  - Sem cartão: `"Gasto registrado."` e `invoiceHref: null` (FR1.3).
  - Cartão sem parcelas: `"Compra lançada na fatura de jan/2027."` (FR1.1).
  - Parcelas: `"3 parcelas a partir da fatura de jan/2027."` (FR1.1).
  - `invoiceHref`: `/cartoes/<cardId>/fatura?mes=AAAA-MM` (FR1.2).
  - Mês curto com `shortMonth` de `src/ledger/domain/installment-rules.ts`; o mês vem de `invoiceMonth` de `src/cards/domain/invoice-month.ts` (mesma regra da primeira parcela e do banco).
- [ ] Testes depois da implementação: `src/app/(app)/recorded-toast.test.ts` (sem cartão, à vista, parcelado com o exemplo do Nubank que fecha no dia 5 em 09/12/2026 dando jan/2027). Rodar.

### Passo 3 — Lógica: lembranças do aparelho e destino marcado
- [ ] Novo módulo `src/ui-kit/QuickAdd/device-memory.ts`: `readLastRecord()` / `rememberLastRecord({ organizerId, cardId })` sobre `localStorage` (chave `orcabeto.quick-record`), tolerante a `localStorage` ausente ou com conteúdo inválido (devolve vazio, nunca lança) (FR3.2, FR6.2, NFR3).
- [ ] Novo módulo puro `src/ui-kit/BottomNav/destinations.ts`: os quatro destinos (Painel `/painel`, Lançamentos `/inicio`, Cartões `/cartoes`, Perfil `/perfil`) e `currentDestinationOf(pathname)`: `/painel*` → Painel; `/inicio`, `/resumo`, `/divisao`, `/membros` → Lançamentos; `/cartoes*` → Cartões; `/perfil*` → Perfil; outro caminho → nenhum (FR2.1, FR2.2); `showsBottomNav(pathname)` é falso em `/lancamentos/*` (FR2.3).
- [ ] Testes depois da implementação: `src/ui-kit/QuickAdd/device-memory.test.ts` e `src/ui-kit/BottomNav/destinations.test.ts`. Rodar.

### Passo 4 — Servidor: o que o "+" do painel precisa (FR3)
- [ ] Em `src/app/_server/ledger-use-cases.ts`, novo caso de uso `loadPanelRecordFor(session)` que devolve `{ organizers: OrganizerSummaryV1[]; personalOrganizerId: string; cards: CardV1[] }`, lendo pelas portas que já existem (`services.organizers.listMyOrganizers()`, `services.cards.listMyCards()` sem arquivados). Nenhuma consulta SQL nova.
- [ ] Handler `panelRecordContext` em `src/app/(app)/ledger-handlers.ts` e a ação `panelRecordContextAction` em `src/app/(app)/ledger-actions.ts`, no mesmo padrão das ações vizinhas (sessão obrigatória, `ActionResult`, mensagem e `correlationId` na falha).
- [ ] Testes depois da implementação: caso no teste de handlers do ledger que já existe (`src/app/(app)/ledger-handlers.test.ts`) com os dublês em memória: devolve organizadores e cartões ativos; sem sessão devolve a falha de sessão. Rodar.

### Passo 5 — Interface: Toast com duas ações (FR1.2)
- [ ] `src/ui-kit/Toast/Toast.tsx`: aceita, além de `action`, um `link` opcional `{ label, href, testId }` (um `next/link`) mostrado antes da ação; alvos de toque de pelo menos 44 × 44 px (NFR1). O aviso continua `role="status"` e `aria-live="polite"`.
- [ ] Posição do aviso acima do "+" e da barra (FR2.4), com a variável `--bottom-nav-offset` do Passo 7.
- [ ] Testes depois da implementação: `src/ui-kit/Toast/Toast.test.tsx` (mostra o link com o endereço e a ação; sem link só a ação). Rodar.

### Passo 6 — Interface: formulário de gasto (FR5, FR6, FR1)
- [ ] `src/ui-kit/QuickAdd/QuickAdd.tsx`, ajuda do "Registrar" (FR5):
  - Ordem da ajuda: "Digite um valor"; os dois textos de valor máximo de hoje; **"Escolha uma categoria"** (novo); "Escolha o cartão das parcelas".
  - Nenhuma categoria vem marcada (FR5.1, como hoje).
  - A linha fica sempre no DOM com `aria-live="polite"` (vazia quando não falta nada) e é ligada ao botão "Registrar" por `aria-describedby` (FR5.3).
  - Continua ligada ao campo de valor e mantém `data-testid="amount-hint"`.
- [ ] Chip de cartão (FR6), em `QuickAdd.tsx` e `sections.tsx`:
  - Quando há pelo menos um cartão ativo, um `select` com aparência de chip fica na linha de "Hoje · <organizador>", visível sem abrir "Mais opções", com nome acessível "Cartão". Os valores são "Sem cartão" e os nomes dos cartões, e ele mantém `data-testid="record-card"` (FR6.1).
  - Começa no cartão lembrado no aparelho quando ele está na lista de cartões ativos; senão, em "Sem cartão" (FR6.2).
  - Sem cartões, o chip não aparece (FR6.3).
  - Com "Repetir todo mês" marcado, o chip fica em "Sem cartão" e desabilitado, como a regra de hoje (BR3.1).
  - "Entra na fatura de …" (`record-invoice-preview`) passa para baixo dessa linha.
  - Em `InstallmentsSection`, o `select` de cartão sai de "Mais opções". "Parcelar no cartão", a contagem, "Valor total | Valor da parcela" e "Cadastrar outro cartão" ficam lá e usam o cartão do chip (FR6.4).
- [ ] Ao registrar com sucesso, `rememberLastRecord({ organizerId, cardId })` (FR3.2, FR6.2).
- [ ] `onRecorded` passa a informar o cartão: `info.card = { cardId, invoiceMonth, installmentCount | null } | null`, calculado com `invoiceMonth` do domínio a partir da data e do dia de fechamento (FR1.1).
- [ ] Testes depois da implementação, em `src/ui-kit/QuickAdd/QuickAdd.test.tsx`:
  - FR5: com R$ 45,90 e sem categoria, a ajuda diz "Escolha uma categoria" e "Registrar" fica apagado; ao escolher a categoria, a ajuda some e o botão fica ativo; vazio diz "Digite um valor"; a ajuda está em `aria-describedby` do botão.
  - FR6: o chip mostra o cartão lembrado; mostra "Sem cartão" quando o lembrado não está na lista (arquivado); não há chip sem cartões; parcelar usa o cartão do chip.
  - FR1: `onRecorded` recebe o mês da fatura e o número de parcelas.
  - Os testes que hoje escolhem o cartão dentro de "Mais opções" são ajustados ao chip. Rodar.

### Passo 7 — Interface: barra de navegação fixa (FR2, NFR1)
- [ ] Novo componente cliente `src/ui-kit/BottomNav/BottomNav.tsx`:
  - Um `nav` com `aria-label="Navegação principal"`, fixo embaixo, `z-30`, abaixo das folhas (`z-40` e acima), com a margem da área segura (`env(safe-area-inset-bottom)`).
  - Quatro links com ícone e texto, alvos de pelo menos 44 × 44 px; o destino atual leva `aria-current="page"` e o estilo marcado (FR2.1, FR2.2, NFR1).
  - `data-testid="bottom-nav"` e `bottom-nav-<destino>`.
  - Usa `usePathname` e não aparece em `/lancamentos/*` (FR2.3).
- [ ] `src/app/(app)/layout.tsx` renderiza `<BottomNav />` depois do `AppShell`. As telas fora do grupo `(app)` (entrar, criar conta, recuperar senha, "Antes de começar", boas-vindas, convite, textos legais) não recebem a barra (FR2.3).
- [ ] `src/app/globals.css`: `--bottom-nav-offset` vale `0px` e passa a `calc(4rem + env(safe-area-inset-bottom))` quando a barra está na página (`body:has([data-testid="bottom-nav"])`). Usam essa variável (FR2.4):
  - o "+" da Início (`HomeScreen.tsx`);
  - o "+" do painel (Passo 8);
  - o aviso (`Toast.tsx`);
  - o espaço de baixo do `AppShell`;
  - o rodapé fixo de "Gastos do mês" (`MonthExpensesScreen.tsx`, `sticky` acima da barra).
- [ ] As folhas (`QuickAdd` e as outras com `z-50` ou mais) continuam por cima da barra, sem mudança (FR2.4).
- [ ] Testes depois da implementação: `src/ui-kit/BottomNav/BottomNav.test.tsx` (marca Cartões na fatura, Lançamentos em Resumo, Perfil em subpágina; nome acessível; some em `/lancamentos/<id>`). Rodar.

### Passo 8 — Interface: "+" no painel (FR3, NFR2)
- [ ] Novo componente cliente `src/app/(app)/painel/PanelQuickAdd.tsx`:
  - O "+" ("Registrar lançamento", `data-testid="fab-add"`), com o mesmo estilo e posição do "+" da Início.
  - Ao tocar, pede `panelRecordContextAction` e escolhe o organizador lembrado (se ainda estiver na lista) ou o Pessoal (FR3.2). Pede as categorias e as pessoas desse organizador por `recordOptionsAction` e abre o mesmo `QuickAdd`, carregado sob demanda (`next/dynamic`, `ssr: false`), com a troca de organizador e os cartões (FR3.1).
  - Ao registrar, a pessoa fica no painel, vê o aviso do Passo 2 (com "Ver fatura" e "Desfazer") e o painel é lido de novo (`router.refresh()`), para os blocos contarem o gasto (FR3.3).
  - Falha ao carregar mostra a mensagem com o código, sem abrir o formulário.
- [ ] `src/app/(app)/painel/page.tsx` renderiza `<PanelQuickAdd … />` fora dos blocos com `Suspense`, sem carregar o formulário na primeira parte da página (NFR2).
- [ ] Testes depois da implementação: `src/app/(app)/painel/PanelQuickAdd.test.tsx` (abre no organizador lembrado "Casa"; sem lembrança abre no Pessoal; depois de registrar chama `router.refresh` e mostra o aviso). Rodar.

### Passo 9 — Interface: aviso da Início com "Ver fatura" (FR1)
- [ ] `src/app/(app)/inicio/HomeScreen.tsx` monta o aviso com `recordedToastOf(info)`: texto da fatura e o link "Ver fatura" (`data-testid="toast-invoice"`) quando houve cartão; "Desfazer" continua no mesmo aviso (FR1.2); sem cartão, o aviso de hoje (FR1.3).
- [ ] Testes depois da implementação: em `src/app/(app)/inicio/HomeScreen.test.tsx`, compra parcelada mostra o texto e o link para `/cartoes/<id>/fatura?mes=2027-01` ao lado de "Desfazer"; gasto sem cartão mostra "Gasto registrado." sem o link. Rodar.

### Passo 10 — Interface: valor real dos gastos fora da parte da pessoa (FR7)
- [ ] `src/app/(app)/painel/ExpenseLines.tsx`: para as marcas `pending-mine`, `pending-other`, `refused-mine` e `refused-other`, a linha mostra `amountCents` (o valor do gasto) apagado e sem sinal (`counts: false`), com o texto de situação que já existe. Vale para o painel e para `/painel/gastos`, que usam o mesmo componente (FR7.1).
- [ ] Nenhuma soma muda (FR7.2): nada nos casos de uso nem no rodapé.
- [ ] Testes depois da implementação: `src/app/(app)/painel/ExpenseLines.test.tsx` ("Remédio do Rafa" de R$ 150,00 aguardando mostra "R$ 150,00" e "aguardando confirmação de Rafa"; recusado mostra "R$ 150,00" e a marca de recusa; uma linha dividida continua com a parte dela). Rodar.

### Passo 11 — Interface: boas-vindas (FR4)
- [ ] `src/app/boas-vindas/WelcomeScreen.tsx`:
  - `WELCOME_TITLE = "Bem-vindo ao Orçabeto"`.
  - Um só parágrafo: "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto."
  - Os botões "Configurar rendimentos" e "Fazer depois" ficam como estão.
- [ ] Testes depois da implementação: `src/app/boas-vindas/WelcomeScreen.test.tsx` (título e texto novos, sem "novo Orçabeto" nem "Agora sua renda"). Rodar.

### Passo 12 — Ponta a ponta (NFR1, NFR4)
- [ ] Atualizar `e2e/u4-balance/welcome.spec.ts` (título novo).
- [ ] Atualizar `e2e/u5-cards/purchase.spec.ts`: texto do aviso da compra no cartão e "Ver fatura" abrindo a fatura do mês.
- [ ] Atualizar `e2e/homologacao/entrega.spec.ts`: o cartão no chip, em vez de dentro de "Mais opções".
- [ ] Atualizar todo outro e2e que registra com cartão e espera "Gasto registrado." (por exemplo em `e2e/support/`): com cartão, o aviso agora fala da fatura.
- [ ] Novo `e2e/usability/quick-wins.spec.ts`, com axe nas telas mudadas:
  - FR3: no painel, "+" abre o formulário no último organizador lançado; registrar R$ 30,00 em Transporte no Pessoal mantém no painel e "Gastos do mês" passa a mostrar o valor.
  - FR2: de Cartões, "Painel" na barra leva ao painel; na fatura, "Cartões" marcado; o formulário aberto cobre a barra e "Registrar" fica visível e tocável; a barra não aparece em `/entrar`.
  - FR1: R$ 600,00 em 3x num cartão diz "3 parcelas a partir da fatura de …" e "Ver fatura" abre a fatura com a parcela de R$ 200,00.
  - FR6: o chip lembra o último cartão.
- [ ] Rodar os e2e mudados e novos.

### Passo 13 — Verificação, documentação e rastreio
- [ ] `npm run typecheck`, `npm run lint` e `npx prettier --check .` limpos.
- [ ] Rodar a suíte de unidade inteira (`npm run test:unit`) para conferir que nada quebrou.
- [ ] Comentários de cabeçalho dos arquivos mudados citam o trabalho `261209-usability-quick-wins` e os FR, no padrão do projeto.
- [ ] `graphify update .` para atualizar o mapa do código.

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

## Rastreio requisito → passo

| Requisito | Passos |
|---|---|
| FR1 (aviso leva à fatura) | 2, 5, 6, 9, 12 |
| FR2 (barra fixa) | 3, 7, 12 |
| FR3 ("+" no painel) | 3, 4, 8, 12 |
| FR4 (boas-vindas) | 11, 12 |
| FR5 (o que falta para registrar) | 6 |
| FR6 (chip de cartão) | 3, 6, 12 |
| FR7 (valor real fora da parte) | 10 |
| NFR1 (acessibilidade) | 5, 7, 12 |
| NFR2 (desempenho) | 8 |
| NFR3 (sem mudança de dados) | 3, 4 |
| NFR4 (qualidade) | 12, 13 |

## Correção — volta 1 do Build and Test

- [x] Tornar estável `src/app/(app)/painel/PanelQuickAdd.test.tsx`, que falhava em 2 de 3 rodadas da suíte completa com cobertura porque o import dinâmico do `QuickAdd` no primeiro toque passava de 1 s. O teste agora pré-carrega `@/ui-kit/QuickAdd/QuickAdd` num `beforeAll` (o mesmo caminho que o `PanelQuickAdd` carrega sob demanda) e a primeira espera pelo formulário aberto, em cada teste, usa `{ timeout: 5_000 }` (`FIRST_OPEN`). As asserções são as mesmas; o app, a configuração global de tempo e os limites de qualidade não mudam.
