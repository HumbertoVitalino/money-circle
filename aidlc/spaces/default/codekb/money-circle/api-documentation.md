# Documentação de APIs

O sistema não expõe API REST pública. As superfícies são: Server Actions e route handlers do Next.js (consumidos só pelas próprias telas), portas internas entre módulos, eventos de domínio em processo, funções SQL restritas e pontos de extensão de UI.

## 1. Server Actions (Next.js)

Todas são POST do próprio Next.js, protegidas pelo `proxy` (origem, sessão, aceite das versões atuais) e por `assertSameOrigin`/`isSameOrigin` no handler. A entrada é validada com zod no handler; a saída é `ActionResult<T>` (`{ ok: true, value }` ou `{ ok: false, kind, reason?, message, correlationId? }`, com `kind` entre `validation`, `not_found`, `conflict`, `unauthenticated`, `forbidden`, `rate_limited`, `unexpected`). Sessão revogada devolve `SESSION_ENDED`; aceite pendente devolve `ACCEPTANCE_PENDING`.

| Arquivo | Ações | Caso de uso |
| --- | --- | --- |
| `src/app/(app)/actions.ts` | `recordTransactionAction`, `loadMoreTransactionsAction`, `retryActivationAction` | registrar lançamento (revalida `/perfil/recorrentes`, `/divisao`, o layout de `/cartoes` e o saldo do painel); próxima página do mês (cursor opaco); repetir ativação |
| `src/app/(app)/ledger-actions.ts` | `undoTransactionAction`, `editTransactionAction`, `changeOwnershipAction`, `confirmExpenseAction`, `refuseExpenseAction`, `decideRefusedAction`, `editPurchaseAction`, `deleteTransactionAction`, `deletePurchaseAction`, `endSeriesAction`, `recordOptionsAction`, `panelRecordContextAction` | desfazer (10 s no servidor), editar (só este mês ou este e os próximos), mudar "de quem é", confirmar ou recusar um gasto "Só de [nome]", decidir um recusado, editar compra parcelada (pelo total), excluir, encerrar série, opções do registro (categorias ordenadas, pessoas); contexto do (+) do Painel (organizadores, Pessoal, cartões e benefícios; desde 2026-12-11) |
| `src/app/(app)/investimentos/actions.ts` (U6 de 261206, só percorrido) | `createBoxAction`, `renameBoxAction`, `updateBoxValueAction`, `archiveBoxAction`, `restoreBoxAction`, `investAction`, `redeemAction`, `deleteMovementAction`, `loadMovementsAction` | caixinhas e seus movimentos |
| `src/app/(app)/vr-va/actions.ts` (U7 de 261206, só percorrido) | `createBenefitAction`, `renameBenefitAction`, `archiveBenefitAction`, `restoreBenefitAction`, `rechargeAction`, `deleteRechargeAction`, `loadRechargesAction`, `loadUsageAction` | benefícios VR/VA, recargas e uso do mês |
| `src/app/(app)/organizer-actions.ts` | `createOrganizerAction`, `switchOrganizerAction`, `deleteOrganizerAction`, `leaveOrganizerAction`, `removeMemberAction`, `inviteAction`, `resendInvitationAction`, `cancelInvitationAction` | organizadores, membros e convites |
| `src/app/(app)/overview-actions.ts` | `monthOverviewAction`, `switcherBalancesAction` | resumo do mês (mês por `resolveMonth`, com o topo do organizador); totais do seletor |
| `src/app/(app)/split-actions.ts` | `splitMonthAction`, `giveConsentAction`, `chooseVisibilityAction`, `withdrawConsentAction` | Divisão do mês; consentimento; visibilidade; parar de usar a renda (o `saveIncomeAction` saiu com a renda por vínculo) |
| `src/app/(app)/balance-actions.ts` | `setStartingWealthAction`, `deferWelcomeAction` | patrimônio inicial; "Fazer depois" das boas-vindas (U4 de 261206) |
| `src/app/(app)/perfil/rendimentos/actions.ts` | `createIncomeSourceAction`, `changeIncomeSourceAction`, `endIncomeSourceAction`, `deleteIncomeSourceAction`, `saveMonthIncomeAction`, `clearAdjustmentAction`, `addOneOffAction`, `removeOneOffAction` | fontes de renda da pessoa, ajustes do mês e entradas avulsas (U1 e U2 de 261206) |
| `src/app/(app)/perfil/account-actions.ts` | `signOutAction`, `setThemeAction`, `deleteAccountAction` | sair, tema, excluir conta |
| `src/app/(app)/cartoes/actions.ts` (U5 de 261206; substitui `perfil/cartoes/actions.ts`) | `createCardAction`, `updateCardAction`, `archiveCardAction`, `restoreCardAction`, `loadEligibleGuestsAction`, `inviteToCardAction`, `answerCardInviteAction`, `cancelCardInviteAction`, `endCardShareAction`, `recordInvoicePaymentAction`, `deleteInvoicePaymentAction`, `recordInvoiceTransferAction`, `deleteInvoiceTransferAction` | cartões, convite e compartilhamento, pagamento e repasse de fatura; todas passam por `card-handlers.ts` (zod, `guarded`, `observe` com o código da rota e o `cardId`, valor digitado em reais convertido por `parseAmountInput`) e revalidam `/cartoes`, `/inicio`, `/painel` e `/pendencias` |
| `src/app/(app)/perfil/categorias/actions.ts` | `createCategoryAction`, `renameCategoryAction`, `archiveCategoryAction`, `restoreCategoryAction` | categorias do organizador atual |
| `src/app/(auth)/actions.ts` | `signUp`, `signIn`, `resendConfirmation` | conta e acesso (com limitador) |
| `src/app/(auth)/recuperar-senha/actions.ts` | `requestRecovery` | link de recuperação |
| `src/app/auth/recuperar/actions.ts` | `continueRecovery` | validar o link de recuperação |
| `src/app/nova-senha/actions.ts` | `savePassword` | nova senha |
| `src/app/convite/actions.ts` | `acceptInvitationAction` | aceitar convite |
| `src/app/antes-de-comecar/actions.ts` | `acceptPolicyAction`, `giveUpSignupAction` | aceite de política e termos; desistir do cadastro |

Ações públicas de conta (lidas a fundo em 2026-12-11, `src/app/(auth)/`): não usam `ActionResult`, e sim o estado de formulário de `useActionState`.

```ts
// AuthFormState (auth-handlers.ts); a mesma forma para signUp, signIn e resendConfirmation
{ status: "idle" | "invalid" | "sent" | "resent" | "wrong_credentials" | "unconfirmed"
        | "rate_limited" | "unavailable" | "email_failed" | "forbidden" | "signed_in";
  message?: string;                         // texto pt-BR de AUTH_MESSAGES
  fieldErrors?: { email?, password?, displayName?, accepted? };
  values: { email: string; displayName?: string };   // nunca a senha
  landing?: "/painel" | "/antes-de-comecar" }        // so em signed_in

// signUp: FormData com email, password, displayName e accepted = "on" (cada texto cortado em 500)
// signIn: FormData com email e password; em signed_in redireciona para /convite (com convite),
//         ou para landing
// resendConfirmation: FormData com email
// requestRecovery: FormData com email; responde sempre "sent" com a mesma mensagem (BR21.9)
```

- `signUp` (`handleSignUp`): confere a origem; valida email, senha (8 ou mais caracteres, com letras e números), nome (até 60) e a caixa de aceite (`signupAcceptanceFor` com as versões atuais do catálogo); aplica `allowSignUp` por endereço; chama `auth.signUp` com `display_name` e o aceite em `user_metadata` e `emailRedirectTo` para `/auth/confirmar` (com `/convite/<código>` quando há convite). Conta existente, email recém-enviado e sucesso dão a mesma resposta `sent` (BR1.4).
- `signIn` (`handleSignIn`): mesma mensagem para email ou senha errados (BR1.7), `unconfirmed` com "Reenviar link", limite por email e endereço; nunca ativa a conta; descarta o `session_meta` antigo e escolhe o destino por `landingAfterSignIn` (sem conseguir ler o aceite, `/painel`, onde o `proxy` confere de novo).
- `resendConfirmation` (`handleResend`): no máximo um por email a cada 60 s; nunca revela se o email existe.

Contrato do organizador e do convite (lido a fundo em 2026-12-20, intenção 261220-guided-onboarding; `src/app/(app)/organizer-actions.ts` e `src/app/convite/invite-handlers.ts`):

```ts
createOrganizerAction({ name })                    // 1 a 60 caracteres; o novo vira o organizador atual
inviteAction({ organizerId, email })               // envia depois do commit; a resposta nunca traz o link
resendInvitationAction, cancelInvitationAction     // o reenvio troca o codigo e mata o link anterior
// recusas (reason): organizer.nameRequired, organizer.nameTooLong, organizer.personal,
//   invitation.emailInvalid, invitation.alreadyMember, invitation.limitReached, invitation.resendTooSoon

acceptInvitationAction(): AcceptAnswer             // sem entrada: o codigo vem do cookie invite_code
// { outcome: "accepted" } | { outcome: "other_email", invitedEmail }
// | { outcome: "expired" | "not_found" | "rate_limited" }
// | { outcome: "unauthenticated" | "forbidden" | "unexpected", correlationId? }
```

- O cookie `invite_code` (HttpOnly, 1 hora) é apagado quando o convite é aceito, venceu ou não existe, e fica em `other_email`, `rate_limited` e nas falhas. `accepted` junta aceito e "já participava", e não diz o nome do organizador à tela.
- Uma pessoa com sessão e sem perfil ativado recebe `unexpected`: `app.accept_invitation` levanta `42501` (leitura do SQL, não exercitado).

- Não há nenhuma outra ação ou rota pública que receba dados de quem visita (lista de espera, contato, origem da visita): o cadastro é a única porta de entrada que grava algo (2026-12-11).

Exemplos de contrato (entrada):

```ts
// recordTransactionAction (handleRecordTransaction em app-handlers.ts, zod), em 2026-12-09
{ organizerId: uuid; amountCents: int; categoryId: uuid; idempotencyKey: uuid;
  kind?: "expense" | "income";        // "income" e recusado depois com kind.expenseOnly
  occurredOn?: "YYYY-MM-DD";          // ate 12 meses a frente (date.tooFar)
  description?: string | null;
  recurring?: boolean;
  installments?: { cardId: uuid; count: int } | null;   // com parcelas, amountCents e o TOTAL
  cardId?: uuid | null;               // U5 de 261206: cartao de compra sem parcelas; null e "Sem cartao"
  ownership?: { ownership: "split" | "author" | "member"; ownerMembershipId: uuid | null } }
```

Na compra parcelada, o contrato só conhece o total: `amountCents` vira `installment_purchase.total_amount_cents`, e o banco escreve as parcelas (`app.write_installments`). Recusas próprias: `installments.count` (fora de 2 a 24), `installments.tooSmall` (total menor que o número de parcelas), `amount.max` (total acima de R$ 9.999.999,99), `installments.card`, `installments.notRecurring`. `editPurchaseAction` também recebe `totalAmountCents` e `installmentCount`. Aceitar o valor da parcela (pedido 4 da intenção 261209-homologation-quick-wins) pode ficar só na tela, convertendo `parcela × N` para o total, ou mudar este contrato; ver `code-quality-assessment.md`. Nota de 2026-12-09 (intenção 261209-usability-quick-wins): a conversão ficou na tela (`totalFromInstallment`), e o contrato continua recebendo o total.

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): o tipo do lado da tela é `QuickAddInput` (`src/ui-kit/QuickAdd/QuickAdd.tsx` L83 a L99). O `QuickAdd` só manda `occurredOn` quando recebe `today` (L464); a data vem do `<input type="date">` como `YYYY-MM-DD`, já no formato do contrato, sem conversão de fuso. Uma correção da data na tela não precisa mudar este contrato enquanto continuar mandando `YYYY-MM-DD` dentro da janela de `validateOccurredOn`. Nota de 2026-12-20: a correção entrou pelo `DateField` (commit `d290546`), e o contrato não mudou.

Saída de `recordTransactionAction` (verificado em 2026-12-09): `TransactionItem` (`src/app/_server/use-cases.ts`) com `transactionId`, `amountCents`, `occurredOn`, `categoryName`, `author`, `description`, `recurring`, `installment` e `ownership`. Na compra parcelada é a **primeira parcela**. O `ExpenseViewV2` que o Ledger devolve traz `card: { cardId, invoiceMonth }`, mas `toItems` não o copia: quem registra não recebe o mês da fatura nem o mês em que o gasto conta (ver `architecture.md`, Interação 9).

Contrato do tema (lido em 2026-12-14, intenção 261214-brand-identity):

```ts
// setThemeAction (src/app/(app)/perfil/account-actions.ts) -> handleSetTheme (account-handlers.ts)
input:  { theme: "automatic" | "light" | "dark" }
output: ActionResult<{ theme: Theme }>
// - recusa outra origem com FORBIDDEN (isSameOrigin); valor fora de THEMES -> kind "validation", reason "theme"
// - NAO exige identidade nem le o banco: so grava o cookie `theme`
//   (path "/", sameSite "lax", secure, httpOnly, maxAge de um ano; BR21.15, nunca dado pessoal)
// - no sucesso, revalidatePath("/", "layout"): o layout raiz reaplica a classe de <html> na proxima renderizacao
```

A ação é postada para o caminho da página que a monta; hoje só o Perfil (`/perfil`, em `PROTECTED_PREFIXES`), então o `proxy` exige sessão e aceite antes de chegar nela. Montada numa página pública (apresentação, entrar, criar conta), a mesma ação funcionaria sem sessão, porque o handler não pede identidade. O navegador não consegue ler nem escrever o cookie (`httpOnly`); o `ThemeSelector` troca a classe de `<html>` sozinho e conta com a ação para guardar a escolha.

## 2. Route handlers HTTP

| Método e caminho | Arquivo | Propósito |
| --- | --- | --- |
| `GET /api/saude` | `src/app/api/saude/route.ts` | saúde: banco alcançável e migrado (`private.health`) |
| `GET /api/saude/config` | `src/app/api/saude/config/route.ts` | conferência da configuração obrigatória (sem valores); também compara com `HEALTH_CHECK_TOKEN` (`route.ts` L10, visto em 2026-12-13) |
| `GET /api/saude/email` | `src/app/api/saude/email/route.ts` | saúde do SMTP, exige o cabeçalho `x-health-check-token` |
| `GET /auth/confirmar` | `src/app/auth/confirmar/route.ts` | confirmação do email do cadastro |
| `GET /auth/confirmar/convite/[codigo]` | `src/app/auth/confirmar/convite/[codigo]/route.ts` | confirmação de cadastro vinda de um convite |
| `POST /auth/google` | `src/app/auth/google/route.ts` | inicia o login com Google (formulário) |
| `GET /auth/google/retorno` | `src/app/auth/google/retorno/route.ts` | retorno do Google |
| `GET /auth/sair` | `src/app/auth/sair/route.ts` | encerra a sessão |
| `GET /convite/[codigo]` | `src/app/convite/[codigo]/route.ts` | abre um link de convite (limitado por endereço) |
| `POST /perfil/exportar` | `src/app/(app)/perfil/exportar/route.ts` | CSV dos lançamentos dos organizadores da pessoa (nunca renda) |

O `proxy` não lê a identidade nas rotas `/api/*` (`src/proxy.ts` L148), e o `matcher` deixa de fora `_next/static`, `_next/image`, `favicon.ico` e arquivos `svg`, `png`, `jpg`, `jpeg`, `webp`, `ico`, `woff` e `woff2` (verificado em 2026-12-11).

Rotas de metadados geradas pelo App Router (desde a intenção 261211, lidas em 2026-12-14): `GET /icon.svg` (de `src/app/icon.svg`), `GET /opengraph-image` (PNG 1200 x 630 de `src/app/opengraph-image.tsx`, `alt` de `LANDING_META.ogImageAlt`), `GET /robots.txt` (`src/app/robots.ts`) e `GET /sitemap.xml` (`src/app/sitemap.ts`, as páginas de `PUBLIC_PAGES` em produção). As quatro são públicas; `icon.svg` fica fora do `matcher` do `proxy` pela extensão.

## 3. Páginas

`/` (redireciona para `/painel` desde a U4 de 261206), `/painel`, `/painel/gastos`, `/pendencias`, `/boas-vindas`, `/inicio`, `/resumo`, `/divisao`, `/membros`, `/cartoes` (U5 de 261206), `/cartoes/[cardId]/fatura` (U5 de 261206), `/lancamentos/[id]`, `/perfil`, `/perfil/rendimentos`, `/perfil/cartoes` (redireciona de forma permanente para `/cartoes`), `/perfil/categorias`, `/perfil/recorrentes`, `/perfil/privacidade`, `/investimentos` (U6 de 261206), `/vr-va` (U7 de 261206), `/entrar`, `/criar-conta`, `/recuperar-senha`, `/auth/recuperar`, `/nova-senha`, `/convite`, `/antes-de-comecar`, `/termos-de-uso`, `/politica-de-privacidade`. As abas do organizador levam o mês por `?mes=YYYY-MM` (`OrganizerTabs`, só quando não é o mês atual).

O que o `proxy` exige de cada página (verificado em 2026-12-11, `src/proxy.ts`; o fluxo do visitante está em `architecture.md`, Interação 13):

| Exigência | Páginas | Sem a exigência cumprida |
| --- | --- | --- |
| Sessão e aceite das versões atuais (`PROTECTED_PREFIXES`) | `/painel`, `/pendencias`, `/boas-vindas`, `/inicio`, `/perfil`, `/membros`, `/lancamentos`, `/resumo`, `/divisao`, `/vr-va` e as subpáginas | sem sessão: `/entrar`; aceite pendente: GET vai para `/antes-de-comecar`, Server Action segue com `x-acceptance-pending` (a ação recusa sem efeito), outra escrita recebe 403 |
| Só sessão (`SESSION_ONLY_PATHS`) | `/antes-de-comecar`, `/nova-senha` | `/entrar`; em `/antes-de-comecar` com aceite em dia, GET vai para `/painel` |
| Nenhuma (públicas) | `/`, `/entrar`, `/criar-conta`, `/recuperar-senha`, `/termos-de-uso`, `/politica-de-privacidade`, `/convite`, `/auth/*`, `/api/*` | — |

Em toda página o `proxy` gera o id de correlação (`x-correlation-id` na resposta), recusa com 403 a escrita de outra origem e, fora de `/api/`, tenta ler a identidade. `/cartoes` (com a fatura) e `/investimentos` não estão em `PROTECTED_PREFIXES`: a própria página exige sessão (`getIdentity` e `redirect("/entrar")`, conferido em 2026-12-11), mas nenhuma camada exige ali o aceite das versões atuais (risco em `code-quality-assessment.md`). Reconferido em 2026-12-13 no commit `1272e9c`: a tabela acima continua valendo, e nesses dois caminhos também não vale a inatividade de 30 dias do cookie `session_meta` nem o cabeçalho `x-acceptance-pending` para as Server Actions (fluxo em `architecture.md`, Interação 14). Desde o commit `4de02c7`, `/` mostra a apresentação ao visitante (não relido).

Nota de 2026-12-14 (intenção 261214-brand-identity, commit `7a7a559`): `PROTECTED_PREFIXES` traz agora também `/cartoes` (com a fatura), `/investimentos` e `/admin` (intenção 261213); a página `/admin` responde "página não encontrada" (`notFound()`, página padrão do Next.js) a quem não é administrador e pede `robots: noindex, nofollow`. `/` foi relida: o visitante vê a apresentação (`LandingPage`), quem tem sessão é redirecionado para `/painel` (`rootDestination`), e uma falha ao ler a identidade conta como visitante. A lista de páginas acima ganha `/admin`.

Metadados das páginas públicas (2026-12-11): `/entrar` "Entrar · Orçabeto", `/criar-conta` "Criar conta · Orçabeto", `/recuperar-senha` "Recuperar senha · Orçabeto", `/termos-de-uso` "Termos de uso · Orçabeto", `/politica-de-privacidade` "Política de privacidade · Orçabeto"; o padrão do layout raiz é "Orçabeto" com a descrição "Seu dinheiro, em ordem. Sozinho ou junto.". Nenhuma página declara Open Graph, `canonical` ou `robots`. Nota de 2026-12-14: `/` declara `title` absoluto e `description` de `LANDING_META`, `canonical` `/`, Open Graph e Twitter; o layout raiz define `metadataBase` a partir de `APP_ORIGIN`; `/admin` declara `robots` sem indexação (detalhe em `technology-stack.md`, Metadados e ativos públicos).

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): o layout raiz também exporta `generateViewport()` (`src/app/layout.tsx` L46 a L60) com `width: "device-width"`, `initialScale: 1`, `interactiveWidget: "resizes-content"` e `themeColor` pelo cookie de tema; é a única configuração de viewport do produto, válida para todas as páginas.

Nota de 2026-12-20 (intenção 261220-guided-onboarding), desvios do primeiro uso: `/painel` sem `?mes=` vai para `/boas-vindas` enquanto `shouldShowWelcome` valer; `/divisao` sem dois membros ativos e `/membros` no Pessoal voltam para `/inicio`; `/convite` sem sessão e com convite válido vai para `/entrar`. `/convite` não exige o aceite legal no `proxy`. Uma rota nova de primeiro uso precisa entrar em `PROTECTED_PREFIXES`, hoje com 13 prefixos (`src/proxy.ts` L47 a L64). Fluxo em `architecture.md`, Interações 20 e 21.

Regra do mês do endereço, por tela (verificada em 2026-12-09 na intenção 261209-homologation-quick-wins; o fluxo está em `architecture.md`, Interação 8):

| Tela | Resolução de `?mes=` | Mês futuro | Seta "Próximo mês" |
| --- | --- | --- | --- |
| `/inicio` | `resolveMonth` em `loadHomeFor` | vira o mês atual | desativada no mês atual (`MonthNav`) |
| `/resumo` (e `monthOverviewAction`) | `resolveMonth` em `loadSummaryFor` | vira o mês atual | idem |
| `/divisao` (e `splitMonthAction`) | `resolveMonth` em `loadSplitFor`; `loadSplitMonth` | vira o mês atual; o caso de uso recusa com `income.futureMonth` | idem |
| `/painel`, `/painel/gastos` | `panelMonthOf` | vira o mês atual; o cálculo recusa com `month.invalid` (`checkPanelMonth`, `checkBalanceMonth`) | idem no `/painel` (`PanelMonthNav`); `/painel/gastos` não tem setas |
| `/perfil/rendimentos` | `entriesMonthOf` (2000-01 até o mês atual) | vira o mês atual | idem, e `goTo` repete o limite |

Atualização de 2026-12-09 (intenção 261209-usability-quick-wins): `/inicio` e `/resumo` agora resolvem com `resolveMonthUpTo` até `lastMonth` (`futureLimit` sobre o último mês com lançamento) e a seta vai até ele; `/painel` e `/painel/gastos` continuam como na tabela. Nova linha:

| Tela | Resolução de `?mes=` | Mês futuro | Seta "Próximo mês" |
| --- | --- | --- | --- |
| `/cartoes/[cardId]/fatura` | `isMonthRef(mes)`, senão o mês atual do calendário | aceito (qualquer mês bem formado) | vai até o mês atual mais 24 (`LATER_MONTHS`, `InvoiceMonthNav`) |

A data de um lançamento vai até o mesmo dia 12 meses à frente (`validateOccurredOn`, `date.tooFar`, "Escolha uma data até 12 meses à frente"); as parcelas, escritas pelo banco, podem cair até 24 meses à frente.

## 4. Portas internas entre módulos (contratos versionados)

| Contrato | Dono | Operações |
| --- | --- | --- |
| `OrganizersPortV1` (`src/organizers/contracts/organizers-port.v1.ts`) | Organizers | `requireActiveMembership` (NOT_FOUND para não membro), `listMyOrganizers`, `getLastUsedOrganizer`, `setLastUsedOrganizer`, `listActiveMembers`, `getMembershipLabels`. `listMyOrganizers` traz `kind` e `activeMemberCount`; **não há leitura de convites pendentes na porta** (só `loadMembers` e o repositório), relido em 2026-12-20 |
| `LedgerPortV1` (`src/ledger/contracts/ledger-port.v1.ts`) | Ledger | `ensureMonth`, `listMonthTransactions` (50 por página, cursor), `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals`, `listTransactionsForExport`, `getSplitExpensesTotal`, `getCategoryUsage`, `countOrganizerTransactions`, `getTransactionMonthRange`, `getMonthTotalsByOrganizer` |
| `CategoriesPortV1` (`src/categories/contracts/categories-port.v1.ts`) | Categories | `validateForTransaction`, `getCategoryNames`, `orderForQuickRecord` |
| `AccountPortV1` (`src/account/contracts/account-port.v1.ts`) | Account | `getCurrentPerson`, `listMyCards` (só os da pessoa), `getCardClosingDay` (nota de 2026-12-09: pelo cabeçalho de `cards-port.v1.ts`, `getCardClosingDay` sai do Account com a U5; não revarrido). Nota de 2026-12-20: hoje são `getCurrentPerson`, `getWelcomeState` e `deferWelcome`; os cartões saíram para `CardsPortV1` |
| `MonthlyOverviewPortV1` (`src/monthly-overview/contracts/monthly-overview-port.v1.ts`) | MonthlyOverview | `getMonthBalances(organizerIds, month)` (ignora organizadores sem vínculo ativo) |
| `Result` (`src/shared-kernel/contracts/result.v1.ts`) | SharedKernel | códigos `NOT_FOUND`, `FORBIDDEN`, `VALIDATION`, `CONFLICT`; `reason` estável; `fields` para validação |
| `LedgerPortV2` (`src/ledger/contracts/ledger-port.v2.ts`, intenção 261206) | Ledger | substitui o V1 sem entradas: `ensureMonth`, `listMonthExpenses`, `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals`, `listExpensesForExport`, `getSplitExpensesTotal`, `getCategoryUsage`, `countOrganizerTransactions`, `getTransactionMonthRange` (primeiro e último mês com lançamento dos organizadores, parcelas futuras incluídas), `getMonthTotalsByOrganizer`, `getMyShareInputs`, `listMyMonthExpenses`, `listMyPendingConfirmations`, `listMyRefusedExpenses`; desde a U5, `ExpenseViewV2.card` (`cardId`, `invoiceMonth`) e todo leitor de mês conta a compra no cartão no mês da fatura |
| `MonthlyOverviewPortV2` (`src/monthly-overview/contracts/monthly-overview-port.v2.ts`) | MonthlyOverview | `getMonthExpenseTotals(organizerIds, month)` com `expenseCents` e `outsideTotalCents`; o V1 fica sem uso |
| `PersonalBalancePortV1` (`src/personal-balance/contracts/personal-balance-port.v1.ts`) | PersonalBalance | `getStartingWealth`, `setStartingWealth`, `getMonthBalance`, `getMyMonthBreakdown`, `getMyMonthExpenses`, `getMyOrganizerShare`, `getTotalWealth`; mês futuro é `month.invalid`, antes do início é `month.beforeStart`. `MonthExpenseLineV1` (linha de "Gastos do mês") traz `amountCents` (o gasto inteiro) e `myValueCents` (o que conta para a pessoa; zero para pendente, recusado e "Só de outra pessoa") |
| `CardsPortV1` (`src/cards/contracts/cards-port.v1.ts`, U5 de 261206, ADR-013; lido em 2026-12-09) | Cards | cartões, compartilhamento, convites, `listEligibleGuests`, fatura (`getInvoice(cardId, invoiceMonth)`), pagamentos e repasses (`recordPayment`, `recordTransfer`, `deletePayment`, `deleteTransfer`), dia de fechamento ao Ledger. `CardV1.currentInvoice` = `{ invoiceMonth, totalCents, status }` da fatura do **mês do calendário** de São Paulo, lida na mesma consulta da lista. NOT_FOUND para cartão que a pessoa não pode ver (nunca FORBIDDEN) |
| `SavingsPortV1` (`src/savings/contracts/savings-port.v1.ts`, U6 de 261206; só o cabeçalho lido em 2026-12-11) | Savings | caixinhas da pessoa (`SavingsBoxV1` com `currentValueCents` em centavos inteiros), aplicações e resgates, movimentos paginados (50); sempre a pessoa da sessão |
| `BenefitsPortV1` (`src/benefits/contracts/benefits-port.v1.ts`, U7 de 261206; só o cabeçalho lido em 2026-12-11) | Benefits | benefícios `vr` e `va` (um ativo de cada tipo por pessoa), recargas paginadas (50), saldo de cada benefício e uso do mês; sempre a pessoa da sessão |
| Catálogo legal (`src/account/legal/catalog.ts`; lido em 2026-12-11) | Account | não é porta versionada, mas é lido pelo `proxy`, pelos handlers de conta e pelas páginas públicas: `LEGAL_DOCUMENTS` (tipo, versão, `effectiveFrom`, `whatChanged?`), `LEGAL_DOCUMENT_TITLES`, `LEGAL_DOCUMENT_PATHS`, `currentVersion(kind, now)`, `currentVersions(now)` (`{ policyVersion, termsVersion }`), `isPublishedVersion`; `readLegalDocument(kind, version)` (só no servidor) e `parseLegalMarkdown` |
| Tema (`src/account/domain/theme.ts`; lido em 2026-12-14) | Account | não é porta versionada: `THEMES`, `DEFAULT_THEME`, `THEME_COOKIE`, `THEME_COOKIE_MAX_AGE`, `THEME_LABELS`, `isTheme`, `parseTheme`, `themeClassName`; lido pelo layout raiz, pelo Perfil, pelo `ThemeSelector` e por `handleSetTheme` |

`TransactionViewV1` (linha da lista) trazia `splitMode: "split" | "individual" | null`, `recurring` e `installment: { number, count } | null`; a vista do V2 (`ExpenseViewV2`) troca `splitMode` por `ownership` (com confirmação e nomes) e mantém `recurring` e `installment`.

Na primeira entrega o IncomeSplit não tinha porta pública; desde a U4 de 261206 ele oferece `getMyShares` e `listWaitingSplits` ao PersonalBalance (por `src/app/_server/personal-balance-deps.ts`; não varrido a fundo). O MonthlyOverview nunca lê o IncomeSplit (ADR-005).

## 5. Eventos de domínio (contrato 5)

Envelope: `eventId` (UUID), `type`, `version: 1`, `occurredAt` (ISO 8601). Só identificadores, nunca nome, email ou valor. Entrega em processo, na transação de quem publica, em sequência; falha de qualquer assinante desfaz tudo; profundidade máxima de encadeamento 8.

| Evento | Canal | Publicado por | Assinantes, na ordem |
| --- | --- | --- | --- |
| `AccountActivated { personId }` | `account.activated.v1` | Account (ativação) | Organizers (U1): cria o "Pessoal" |
| `OrganizerCreated { organizerId, kind }` | `organizers.organizer-created.v1` | Organizers | Categories (U1): categorias padrão |
| `AccountDeleted { personId }` | `account.deleted.v1` | Account (exclusão) | Organizers (U3); "Ledger (U4)": apaga os cartões da pessoa (desde a U5 de 261206, o Cards: `on-account-deleted.ts`) |
| `MembershipEnded { organizerId, membershipId, reason }` | `organizers.membership-ended.v1` | Organizers (sair, remover, exclusão de conta) | IncomeSplit (U6): congela e apaga a renda do vínculo; desde a U5 de 261206 também o Cards (`on-membership-ended.ts`) |
| `OrganizerDeleted { organizerId, reason }` | `organizers.organizer-deleted.v1` | Organizers | Categories (U2), Ledger (U4), IncomeSplit (U6) |

## 6. Funções SQL restritas

Todas `SECURITY DEFINER` com `search_path = ''`; conferem o chamador sozinhas (o dono ignora a RLS); recusa levanta erro (`42501`, `22023`, `55000`, `P0401`) e desfaz a transação.

**`app.*` para `authenticated` (dentro da transação da pessoa):**

| Função | Propósito |
| --- | --- |
| `app.is_active_member(organizer_id)` | base das políticas por organizador |
| `app.create_shared_organizer(name)` | cria organizador compartilhado com a pessoa como dona |
| `app.is_member_email(organizer_id, email)` | só sim/não, para convite |
| `app.accept_invitation(token_hash)` | aceita convite; `accepted`, `already_member`, `other_email`, `expired`, `not_found`; exige perfil ativado e trava a linha do convite |
| `app.defer_my_welcome()` (U4 de 261206) | grava `user_profile.welcome_deferred_at` só na primeira vez; um gatilho impede que mude depois |
| `app.set_my_starting_wealth(amount_cents)` (U4 de 261206) | patrimônio inicial da pessoa; o mês de início é o da primeira gravação |
| `app.end_membership(membership_id, reason)` | `left`, `removed`, `account-deleted`; zera pessoa e nome |
| `app.transfer_ownership_on_exit(organizer_id)` | passa a posse ao membro mais antigo |
| `app.delete_organizer(organizer_id)` | dono apaga compartilhado (convites, vínculos, organizador) |
| `app.delete_sole_organizer_on_account_deletion(organizer_id)` | só com `app.account_deleting = on` |
| `app.delete_my_pending_invitations()` | convites ao email da pessoa |
| `app.ensure_series_month(organizer_id, month)` | escreve ocorrências faltantes (até 12 meses à frente), copiando autor e `split_mode` |
| `app.write_installments(purchase_id)` | reescreve as 2 a 24 parcelas, copiando autor e `split_mode` |
| `app.delete_organizer_ledger(organizer_id)`, `app.delete_organizer_categories(organizer_id)` | limpezas de `OrganizerDeleted` |
| `app.delete_my_cards_on_account_deletion()` | cartões na exclusão de conta |
| `app.month_split(organizer_id, month)` | divisão do mês em jsonb; único leitor das rendas dos outros |
| `app.freeze_split_on_exit(membership_id, reason)` | congela meses fechados e apaga renda e preferência do vínculo |
| `app.withdraw_income_consent(organizer_id)` | "Parar de usar minha renda" |
| `app.delete_organizer_income_split(organizer_id)` | limpeza de renda de `OrganizerDeleted` |
| `app.lock_my_account()`, `app.delete_my_account()`, `app.delete_my_unactivated_account()` | exclusão de conta |

**Acrescentadas pela U5 de 261206** (`supabase/migrations/20261209091739_u5_shared_cards.sql`, lida por cima em 2026-12-09):

| Função | Propósito |
| --- | --- |
| `app.invoice_month(date, closing_day)` | mês da fatura: até o dia de fechamento efetivo (ou o último dia do mês, se menor), o mês da data; depois, o seguinte. Mesma regra de `firstInstallmentMonth` (teste de equivalência) |
| `app.transaction_card_guard()` (gatilho) | grava `closing_day_used`, `invoice_month` e `counting_month` do lançamento no cartão; o cliente só pode pedir `card_id` |
| `app.my_cards()` | cartões da pessoa e os compartilhados com ela, com total e situação da fatura de `to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM')` |
| `app.my_card_invites()`, `app.my_card_eligible_guests(card_id)` | convites recebidos; quem pode ser convidado |
| `app.card_invoice(card_id, invoice_month)` | fatura de um mês (itens, pagamentos, repasses, parte do convidado) |
| `app.record_invoice_payment(...)`, `app.delete_invoice_payment(payment_id)`, `app.record_invoice_transfer(...)`, `app.delete_invoice_transfer(transfer_id)` | pagamento da dona e repasse, idempotentes pela chave |
| `app.cards_on_membership_ended(membership_id)`, `app.cards_on_account_deleted()` | reações do Cards |

**Para `app_server` (caminho sem pessoa, `withServerCall`, lista fechada):** `private.check_attempt`, `private.is_blocked`, `private.record_failure`, `private.health`, `private.record_metric`, `private.invitation_preview`, `private.take_invite_quota`, `private.assert_live_session`, `app.mark_recovery_link_used`, `app.recovery_link_was_used`.

Nota de 2026-12-13 (intenção 261213-pre-release-admin): a lista fechada do caminho sem pessoa está em `ServerFunctions` (`src/platform/db/server-call.ts`); nenhuma função `app.*` ou `private.*` devolve números de várias pessoas, e nenhuma é de administração. As colunas que um funil leria estão em `dependencies.md` (Dados do funil).

**Sem papel cliente:** `private.split_expense_total` (só chamada por `month_split` e `freeze_split_on_exit`), `private.auth_users_references`, e as tarefas do pg_cron `private.revoke_idle_sessions`, `private.cleanup_unactivated_users`, `private.purge_deletion_log`, `private.purge_recovery_link_use`.

**Gatilhos:** `membership_copy_display_name`, `installment_purchase_card_change` (`app.check_purchase_card_change`, SECURITY INVOKER), `monthly_income_frozen_month` (`app.refuse_income_in_frozen_month`).

Resposta de `app.month_split` (validada com zod em `split-repository.ts`):

```json
{ "status": "missing | no-split | complete", "month": "2026-12", "splitTotalCents": 120000,
  "members": [ { "membershipId": "…", "reported": true, "amountCents": null,
                 "proportionBasisPoints": 6000, "shareCents": 72000 } ] }
```

Mês congelado acrescenta `status: "frozen"`, `frozenAt`, `reason`, `reasonMembershipId`.

## 7. Pontos de extensão de UI (contrato 8)

| Contrato | Registros atuais |
| --- | --- |
| `OrganizerTabV1 { id, label, order, href?, visibleWhen({organizerKind, activeMemberCount}) }` | Lançamentos (10, `/inicio`), Resumo (20, `/resumo`), Divisão (30, `/divisao`, só compartilhado com 2+), Membros (40, `/membros`, só compartilhado) |
| `ProfileItemV1 { id, label, order, href, destructive? }` | Nome e email (10), Rendimentos (15, desde 261206), Exportar meus dados (20), Cartões (30, `/cartoes` desde a U5 de 261206), Categorias (40), Lançamentos recorrentes (50), Tema (60), Privacidade e dados (70), Sair (80), Excluir minha conta (90) |
| `TransactionFormSectionV1 { id, order, visibleWhen({organizerKind, activeMemberCount, mode}), Component }` | description (10), recurring (20, criar), installments (30, criar; desde a U5 de 261206 também a escolha do cartão de qualquer gasto, "Sem cartão" de início, com "Entra na fatura de [mês]"; desde a intenção 261209-homologation-quick-wins, "Valor total \| Valor da parcela"), ownership "De quem é" (40, todo compartilhado; substituiu split-mode). Todas aparecem só com "Mais opções" aberto no `QuickAdd` |
| `TransactionMarkV1 { id, render(tx) }` | recorrente, n/N, texto de "de quem é" do ponto de vista de quem vê (`rowMark`; Dividida e Pessoal sem marca) |
| `OrganizerSwitcherBalanceSlotV1 { getBalances(ids) }` | preenchido pelo U5 |

Não existe ponto de extensão de navegação global: nenhuma unidade registra itens de uma barra de navegação (2026-12-09). Confirmado em 2026-12-11: o `BottomNav` tem os quatro destinos fixos em `src/ui-kit/BottomNav/destinations.ts` (`DESTINATIONS`), fora do contrato 8; nenhum ponto de extensão cobre páginas públicas. Relido em 2026-12-13: o Perfil (`src/app/(app)/perfil/page.tsx`) tira o item `account` (o nome e o email são desenhados à parte), desenha `export`, `theme`, `sign-out` e `delete-account` como controles e qualquer outro item como `Link` para o `href`, com `data-testid="profile-item-<id>"` e cor de destrutivo quando `destructive`; um item novo com `href` `mailto:` cabe nesse ramo sem código novo na página.

Nota de 2026-12-14 (intenção 261214-brand-identity): nenhum ponto de extensão cobre cabeçalho, atalho de tema, marca ou casca de página; o item `theme` (`THEME_PROFILE_ITEM_ID` em `registrations/u7.ts`) é desenhado pelo Perfil como `ThemeItem`, e o link de retorno ("Enviar sugestão ou relatar problema") como `FeedbackItem`, fora do registro.

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): a data e o organizador do registro rápido não são uma seção do contrato 8; ficam no próprio `QuickAdd`, na linha "Hoje · [organizador]" (ver `component-inventory.md`, UiKit, "Folha comum, teclado e data"). Mover a data para fora dessa linha não toca o registro das seções. Nota de 2026-12-20: a data já saiu dela (linha "Quando").

Nota de 2026-12-20 (intenção 261220-guided-onboarding): também não há ponto de extensão para boas-vindas, passos de primeiro uso ou blocos do Painel; os blocos são escritos em `src/app/(app)/painel/page.tsx` e `blocks.tsx`.

## 8. Integrações externas

- **Supabase Auth** (`@supabase/ssr`): validação do token por chave pública (ou `getClaims`), cookies HTTP-only, confirmação por email, Google OAuth, recuperação de senha.
- **Supabase Management API** (só scripts e `deliver.yml`): conferência e aplicação da configuração do Auth.
- **SMTP Brevo** (`nodemailer`): convites (remetente `contato@orcabeto.com.br`) e emails do Auth.
- **Vercel CLI** (só `deliver.yml`): `pull`, `build`, `deploy --environment`.
- **Postgres de produção como dono do banco** (só `indicators.yml`, 2026-12-13): uma consulta diária a `private.request_metric` pelo pooler em modo sessão (ver `architecture.md`, Interação 15).
- Nenhuma integração de análise de visitas, pagamento, captação de contatos ou chat existe (2026-12-11); a CSP bloquearia qualquer uma delas no navegador sem uma exceção explícita (ver `architecture.md`, "Superfície pública e CSP").
- **Google Fonts** (2026-12-14): só no build, por `next/font/google`; o navegador nunca fala com o Google para fontes. Nenhuma biblioteca de ilustração, animação ou ícone é buscada de fora em tempo de execução.
- Nenhuma biblioteca de seletor de data, de folha inferior ou de teclado (2026-12-16): a data usa o seletor nativo do navegador, e a folha usa só o `Dialog` do `radix-ui`.
