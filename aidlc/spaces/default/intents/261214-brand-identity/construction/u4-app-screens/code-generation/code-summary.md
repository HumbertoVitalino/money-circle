# Resumo do código: U4, telas do app

## O que foi construído

As telas do app passaram para a identidade Aconchego, grupo a grupo (G8, G3, G5, G6, G7), seguindo o plano aprovado em `code-generation-plan.md`. O comportamento das telas não mudou (FR6.4): mesmas rotas, mesmos dados, mesmas regras e mesmas mensagens de validação. Não há migração, tabela, coluna nem variável de ambiente nova.

- **G8, folhas (FR6.5, FR9.1):** as 13 folhas (`QuickAdd`, `CardDialog`, `CardShareDialog`, `IncomeSourceForm`, `MonthIncomeDialog`, `OneOffIncomeForm`, `OrganizerSwitcher`, `StartingWealthForm`, `SavingsDialogs`, `BenefitsDialogs`, `InviteDialog`, `CategoryDialog` e o diálogo do `EditScreen`) usam a `Sheet` da U3, com a ação principal no rodapé. Títulos, campos, botões, mensagens e `data-testid` ficaram. A camada segue a ordem de antes (`stackLevel` 0, 1 e 2). O registro rápido manteve a data e o organizador à vista (decisão 3) e ganhou o valor grande, as categorias em pílula e "Registrar" na largura toda.
- **G3, conta e entrada (FR6.1, FR7.1, FR13.1):** `/entrar`, `/criar-conta`, `/recuperar-senha`, `/nova-senha`, `/auth/recuperar`, `/convite` e `/antes-de-comecar` usam a casca nova `EntryShell` (botão de tema no canto, rosto da gatinha com 72 px, nome e frase da marca). `/boas-vindas` tem a gatinha brincando e "Que bom ter você aqui!". As páginas legais usam `type-title` e `type-body` sem mudar o conteúdo.
- **G5, lançamentos (FR6.1 a FR6.3, FR7.1, FR7.2):** `/inicio`, `/resumo`, `/divisao`, `/painel/gastos`, `/pendencias`, `/membros` e `/lancamentos/[id]` usam o cabeçalho comum `ScreenHeader`, os estados de erro e carregamento comuns (`ScreenError`, `ScreenLoading`) e os componentes `BalanceCard`, `MonthlyBars`, `SplitPanel`, `PendingList` e `OrganizerSwitcher` no desenho novo.
- **G6, cartões (FR6.1, FR7.1):** `/cartoes` e a fatura com `InvoiceSummary`, `InvoiceItems` e `CardList` no desenho novo.
- **G7, perfil (FR6.1, FR7.1):** `/perfil` foi reorganizado em `ProfileScreen` (dados num card, itens num card com setas, `ThemeSelector` de três partes que continua um `radiogroup`, "Sair" em contorno), mais as subpáginas, `/investimentos` e `/vr-va`.
- **Ícones (decisão 6):** todos os ícones vêm do `Icon` próprio. O `lucide-react` saiu do `package.json`, e `src/ui-kit/Icon/no-lucide.test.ts` falha se ele voltar.
- **Capturas da apresentação (FR5.3):** as quatro imagens de `src/app/_landing/screens/` foram refeitas com `npm run shots:landing`.

## Arquivos

A lista completa está em `source-manifest.json` (173 entradas; `e2e/u4-screens/` entra como pasta). Os novos:

- `src/app/(app)/ScreenHeader.tsx`, `ScreenError.tsx`, `ScreenLoading.tsx`: cabeçalho, erro e carregamento comuns das telas do app.
- `src/ui-kit/AppShell/EntryShell.tsx`: casca das telas de conta e entrada.
- `src/app/(app)/perfil/ProfileScreen.tsx` e `profile-row.ts`: a tela do perfil.
- `src/ui-kit/States/use-moved-action-focus.ts`: devolve o foco quando a ação de um estado vazio muda de lugar.
- `src/testing/screen-expectations.ts` e `sheet-expectations.ts`: asserções comuns dos testes de tela e de folha.
- `e2e/support/screens.ts` e `e2e/u4-screens/` (`sheets`, `account`, `transactions`, `cards`, `profile`).

Mudanças fora das telas: `src/benefits/domain/usage.ts` trocou só a frase do estado vazio do VR/VA (R14); `src/ui-kit/Button`, `TextField`, `States` e `LegalDocumentDialog` ganharam ajustes de variante e espaçamento usados pelas telas; `e2e/support/animations.ts` e seis testes de ponta a ponta antigos passaram a conferir os seletores e frases de estado vazio novos, sem mudar nenhum fluxo.

## Decisões de implementação

As nove decisões do plano foram seguidas como escritas. Frases novas de estado vazio, para você conferir (todas sob o título "Nada por aqui ainda."; nenhuma nomeia a gatinha):

- Lançamentos: "Que tal registrar o primeiro gasto?", com a ação "Registrar gasto", que abre o registro rápido.
- Lançamentos de um mês: "Os gastos de dezembro aparecem aqui assim que forem registrados."
- Gastos do mês: "Os gastos do mês aparecem aqui, separados por categoria."
- Fatura: "As compras desta fatura aparecem aqui."
- Pendências: "Nada esperando por você. O que precisar da sua resposta aparece aqui."
- Recorrentes: "Marque “Repetir todo mês” ao registrar um gasto em Casa e ele aparece aqui."
- Rendimentos: "Que tal adicionar o que entra todo mês? Pode ser um salário, por exemplo."
- Cartões: "Que tal cadastrar um cartão? As compras vão para o mês certo da fatura."
- Investimentos: "Que tal criar uma caixinha para separar o que você guarda?"
- VR/VA: "Que tal cadastrar seu VR ou VA para acompanhar o saldo?" e, no mês sem uso, "Os gastos pagos com VR em novembro aparecem aqui."
- Painel do mês vazio: "Que tal pôr o mês em ordem hoje?"

## Testes

Conferência final (passo 15), em 2026-12-16:

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | passou |
| `npx eslint . --max-warnings=0` | passou, sem avisos |
| `npx prettier --check .` | passou |
| Comando do Vitest de `unit-test-instructions.md` | 63 arquivos, 773 testes, todos passaram |
| `npx vitest run --project unit` (a suíte inteira) | 244 arquivos, 2732 testes, todos passaram |
| `npx playwright test e2e/u4-screens` | 26 de 26 |
| `npm run build` e `node scripts/check-font-budget.mjs` | passou; fontes com 110,7 KB de 120,0 KB |
| `npx playwright test` (a suíte inteira) | 177 de 177 na segunda execução (veja abaixo) |
| `graphify update .` | passou |

A primeira execução da suíte inteira teve uma falha: `e2e/admin/admin.spec.ts:51` recebeu 500 em `/admin`. Ela não vem da U4, que não toca no `/admin` nem no banco: o banco local acumulou 2.129.381 lançamentos e 5.813 contas de execuções antigas, e `app.admin_overview()` passou a levar 4,35 s, perto do limite de 5 s do `statement_timeout`. O arquivo sozinho passou (5 de 5) e a segunda execução da suíte passou inteira. Nenhum limite, dado ou código foi mudado por isso.

## Testes escritos e não executados nesta etapa

- A suíte de integração com o banco (`tests/integration/`) não rodou aqui: esta unidade não muda banco nem acesso a dados, e as instruções deixam essa suíte para o Build and Test.
- O piso de 80% de cobertura de linhas não foi medido aqui; o Build and Test mede na suíte inteira.

## Desvios do plano

Nenhum. O passo 15 não precisou de correção no código.

## Pontos para você decidir depois

- Com muitos dados, o painel administrativo (`app.admin_overview()`, da intenção 261213) fica perto do limite de 5 s. No CI o banco começa vazio e isso não aparece; em produção pode aparecer se a base crescer.
- O banco local continua crescendo a cada execução da suíte; um `supabase db reset` local resolve quando você quiser.
