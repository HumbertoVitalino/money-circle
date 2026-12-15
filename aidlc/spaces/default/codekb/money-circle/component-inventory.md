# Inventário de componentes

Cada título de nível 3 abaixo é o nome exato do componente usado no bloco de escopo de `reverse-engineering-timestamp.md`.

## Componentes

### Platform

- **Local**: `src/platform/`
- **Responsabilidade**: infraestrutura transversal. `db/`: schema Drizzle de todas as tabelas, pool único (`client.ts`), caminho com a pessoa (`withPersonTransaction`), caminho sem pessoa (`withServerCall`, lista fechada de funções), erros (`SessionRevokedError`, `DatabaseUnavailableError`, `toDataAccessError`). `events/`: barramento em processo, eventos V1, registro de assinantes e catálogo AsyncAPI. `auth/`: identidade validada (`personId`, `sessionId`, email, nome) e cookies. `http/`: origem e cabeçalhos de segurança (CSP só `'self'`, exceção do `form-action` do Google). `rate-limit/`: limites de entrar, cadastrar, reenviar, convite e recuperação com chaves HMAC. `log/`: linha de log sem dados pessoais e métricas.
- **`http/`, lido a fundo em 2026-12-11**: `origin.ts` (`isSafeMethod` para GET, HEAD e OPTIONS; `appOrigin()` de `APP_ORIGIN`, que lança `ServerConfigurationError` se faltar; `isSameOrigin`, que recusa `null` e origem ausente; `assertSameOrigin` com `ForbiddenOriginError` 403) e `security-headers.ts` (`contentSecurityPolicy` e `securityHeaders`, montados no build por `next.config.ts` com `SUPABASE_URL`; as diretivas estão em `architecture.md`, "Superfície pública e CSP"), com teste de cada diretiva.
- **`db/`, lido a fundo em 2026-12-13** (`client.ts`, `person-transaction.ts`, `server-call.ts`): `client.ts` é o único lugar que cria o pool (`DATABASE_URL`, pooler em modo transação como `app_server`; `max: 1`, `prepare: false`, `max_pipeline: 1`, `application_name: "money-circle"`; falta da variável lança `ServerConfigurationError`). Caminho 1, `withPersonTransaction`: `BEGIN`, `set_config('role','authenticated',true)`, `request.jwt.claims` com `sub`, `role` e `session_id`, e `private.assert_live_session` no mesmo comando. Caminho 2, `withServerCall`: uma chamada tipada a uma função da lista `ServerFunctions` (`private.check_attempt`, `is_blocked`, `record_failure`, `health`, `record_metric`, `invitation_preview`, `take_invite_quota`, `app.mark_recovery_link_used`, `app.recovery_link_was_used`), como `app_server`, sem assumir `authenticated`. Nenhum dos dois serve a um administrador (ver `architecture.md`, "Acesso ao banco e operador").
- **Depende de**: drizzle-orm, postgres.js, @supabase/ssr, zod; os módulos de domínio só para montar o registro de eventos.
- **Usado por**: todos os módulos e a camada web.

### SharedKernel

- **Local**: `src/shared-kernel/`
- **Responsabilidade**: `Money` em centavos inteiros (`MAX_TRANSACTION_CENTS`, `splitCents`, `splitProportionally` com `bigint`), `MonthRef`/`CivilDate` no fuso `America/Sao_Paulo`, `Result` e auxiliares (`ok`, `fail`, `notFound`, `validation`, `isUuid`), formatação BRL, leitura do valor digitado.
- **Depende de**: nada.
- **Usado por**: todos os módulos de domínio, a camada web e o UiKit.

### Account

- **Local**: `src/account/`
- **Responsabilidade**: perfil e ativação (`activate-person`), aceite versionado de política e termos (`policy-acceptance`, `legal/` com os textos `2026-12-v1`), sessão e inatividade (`session-meta`), tema, recuperação de senha e marcador de link usado, exclusão de conta tudo ou nada (`delete-account`, `redelete-accounts` para depois de uma restauração), **cartões da pessoa** (`manage-cards`, `card-repository`: nome de 1 a 40 caracteres, dia de fechamento 1 a 31, arquivar e restaurar, nunca apagar). Implementa `AccountPortV1`. Nota de 2026-12-09: desde a U5 de 261206 os cartões estão no componente Cards (ADR-013); o Account guarda também o estado das boas-vindas (`getWelcomeState`, "Fazer depois"). Não revarrido.
- **Textos legais (`legal/`, lido a fundo em 2026-12-11)**: catálogo com três versões publicadas: política `2026-12-v1` e termos `2026-12-v1` (vigência 2026-12-01) e política `2026-12-v2` (vigência 2026-12-10, com `whatChanged` mostrado em "Antes de começar"); os termos não mudaram. A versão atual é escolhida pela data civil de Brasília; sem versão em vigor, `currentVersion` lança erro (defeito de publicação). Os arquivos Markdown são lidos do disco só no servidor (`read-document.ts`, apenas versões do catálogo, sem o comentário de revisão do topo) e transformados em blocos de dados (`markdown.ts`: `#`, `##`, parágrafos, listas com `- ` e `**negrito**`), nunca em HTML. Os dois textos ainda são rascunhos a revisar pelo dono do produto antes da produção. Os termos dizem que o serviço é oferecido "como está, sem custo". A semente de homologação aceita exatamente as versões atuais (`seed-versions.test.ts`). Relido em 2026-12-13 (`catalog.ts`): o catálogo tem agora quatro versões, com a política `2026-12-v3` (vigência 2026-12-11, `whatChanged` "A política agora explica os cookies que o Orçabeto usa."); os termos continuam `2026-12-v1`. O email de contato não está nos textos: vem de `PRIVACY_CONTACT_EMAIL`.
- **Sessão e inatividade (`domain/session-meta.ts`, lido a fundo em 2026-12-13)**: cookie `session_meta` assinado (HMAC-SHA256, `SESSION_META_SECRET` com pelo menos 32 caracteres) com `{sid, pv, tv, lu}`; `IDLE_LIMIT_MS` de 720 h (BR21.12), `REWRITE_AFTER_MS` de 1 h; `decideSessionMeta` devolve `expired`, `acceptancePending` (versões aceitas diferentes das atuais) e `rewrite`. Só o `proxy` usa, e só nos caminhos que ele protege (ver `architecture.md`, Interação 14).
- **Tema (`domain/theme.ts`, percorrido em 2026-12-14)**: `THEMES = ["automatic", "light", "dark"]`, `DEFAULT_THEME = "automatic"`, `THEME_COOKIE = "theme"`, `THEME_COOKIE_MAX_AGE` de um ano, `THEME_LABELS` ("Automático", "Claro", "Escuro"), `isTheme`, `parseTheme` (valor ausente ou desconhecido vira "Automático") e `themeClassName` (nenhuma classe para "Automático"). Lido pelo layout raiz, pelo Perfil, pelo `ThemeSelector` e por `handleSetTheme`. O aviso de cookies usa `domain/cookie-consent.ts` (`COOKIE_CONSENT_COOKIE`, `needsNotice`, `cookieSummaryByCategory`), lido pelo layout raiz e pelo `CookieNotice` (não aberto).
- **Tabelas**: `user_profile`, `policy_acceptance`, `account_deletion_log`, `recovery_link_use`, `card`.
- **Depende de**: Platform, SharedKernel.
- **Usado por**: Ledger (dia de fechamento do cartão), camada web; assina `AccountDeleted` ("Ledger (U4)") para apagar os cartões. O catálogo legal é lido também pelo `proxy`.

### Organizers

- **Local**: `src/organizers/`
- **Responsabilidade**: organizador pessoal e compartilhados, vínculos (papéis `owner`/`member`, estados `active`/`ended`), último organizador usado, ordem do seletor, convites (código aleatório com hash, 7 dias, cotas de envio, email por SMTP), membros, sair, remover, excluir organizador, passagem de posse. Implementa `OrganizersPortV1`. Reage a `AccountActivated` (cria o "Pessoal") e a `AccountDeleted` (apaga ou passa adiante cada organizador da pessoa e publica `OrganizerDeleted`/`MembershipEnded`).
- **Tabelas**: `organizer`, `membership`, `invitation`; `private.invite_quota`.
- **Depende de**: Platform, SharedKernel, `LedgerPortV1.countOrganizerTransactions`.
- **Usado por**: todos os módulos que exigem vínculo ativo.

### Categories

- **Local**: `src/categories/`
- **Responsabilidade**: categorias por organizador e tipo, lista padrão (10 de gasto e 5 de entrada), nomes únicos sem diferenciar maiúsculas e acentos, "Outras" fixa, arquivar e restaurar, ordem do registro rápido pelas 5 mais usadas. Implementa `CategoriesPortV1`. Reage a `OrganizerCreated` e `OrganizerDeleted`.
- **Tabelas**: `category`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, uso por categoria vindo do `LedgerPortV1.getCategoryUsage`.
- **Usado por**: Ledger, MonthlyOverview, camada web.

### Ledger

- **Local**: `src/ledger/`
- **Responsabilidade**: lançamentos **só de gasto** desde a U1 de 261206 (`validateKind`), com idempotência, data (até 12 meses à frente, `validateOccurredOn`, `DATE_WINDOW_MONTHS`), descrição, desfazer em 10 s, edição e exclusão por qualquer membro ativo; séries recorrentes (escritas pelo banco ao garantir o mês, "só este mês" ou "este e os próximos", encerrar); compras parceladas no cartão (2 a 24 parcelas, valor digitado e guardado como **total**, mês pela regra do fechamento, última parcela leva a diferença; `installment-rules.ts`); "de quem é" (`ownership`: `split`, `author`, `member`, com confirmação `pending`/`confirmed`/`refused` decidida pelo banco; `ownership.ts`, `ownership-kinds.ts`, `change-ownership.ts`, `answer-confirmation.ts`, `decide-refused.ts`), que substituiu a marca `split_mode`; lista paginada por cursor; totais do mês, por categoria, por mês, por organizador (fora pendentes e recusados); entradas da cota da pessoa (`getMyShareInputs`), gastos do mês da pessoa, listas de pendentes e recusados; primeiro e último mês com lançamento (`getTransactionMonthRange`); exportação. Implementa `LedgerPortV2` (o V1 sem renda). Reage a `OrganizerDeleted` e `MembershipEnded`. Desde a U5 de 261206 (lido por cima em 2026-12-09): gasto com cartão sem parcelas (`cardId`), `ExpenseViewV2.card` com o mês da fatura, e toda leitura de mês por `counting_month`; ao registrar uma compra parcelada devolve a primeira parcela.
- **Tabelas**: `transaction` (com `card_id`, `closing_day_used`, `invoice_month` e `counting_month` desde a U5), `recurring_series`, `installment_purchase` (com as colunas de "de quem é").
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `CategoriesPortV1`, `AccountPortV1.getCardClosingDay` (desde a U5, o dia de fechamento vem do Cards).
- **Usado por**: IncomeSplit (`ensureMonth`), MonthlyOverview, Organizers (contagem), camada web.

### Cards

- **Local**: `src/cards/` (U5 de 261206; lido por cima em 2026-12-09, intenção 261209-usability-quick-wins)
- **Responsabilidade**: cartões da pessoa (nome, dia de fechamento, arquivar e restaurar), compartilhamento com um convidado (convite, aceite ou recusa, cancelamento, fim), fatura por mês com itens, situação (`open`, `partially-paid`, `paid`), pagamentos da dona e repasses do convidado com parte do convidado (`card-share.ts`, `guest-share.ts`, `invoice.ts`), regra do mês da fatura (`invoiceMonth`, que reaproveita `firstInstallmentMonth`) e do mês em que o gasto conta (`countingMonth`). Implementa `CardsPortV1`; `CardV1.currentInvoice` é a fatura do mês do calendário (`app.my_cards`). Reage a `MembershipEnded` e `AccountDeleted`.
- **Tabelas**: `card`, `card_share`, `invoice_payment`, `invoice_transfer`; grava pelo gatilho as colunas de fatura de `transaction`.
- **Depende de**: Platform, SharedKernel, `@/ledger/domain/installment-rules` (regra do fechamento), funções `app.my_cards`, `app.card_invoice`, `app.record_invoice_payment`, `app.record_invoice_transfer` e outras.
- **Usado por**: Ledger (dia de fechamento), camada web (`/cartoes`, fatura, bloco "Cartões" do Painel, Pendências), UiKit (`CardList`, `InvoiceSummary`, `InvoiceItems`, `InvoiceRecordForm`, `CardShareDialog`, prévia de fatura do `QuickAdd`).

### IncomeSplit

- **Local**: `src/income-split/`
- **Responsabilidade**: renda mensal **por vínculo** num organizador compartilhado com 2 ou mais membros ativos (`requireSplit`), validação (valor positivo até o máximo, mês nunca futuro), sugestão do mês anterior, consentimento na primeira renda, visibilidade (`proportion` ou `amount`), aviso de dedução com exatamente 2 membros, estados do mês (`frozen`, `missing`, `no-split`, `complete`) e seus textos, faixa de renda pendente, retirada do consentimento. Reage a `MembershipEnded` (congela) e `OrganizerDeleted` (apaga). Não tem porta pública.
- **Tabelas**: `monthly_income`, `income_sharing_settings`, `split_snapshot`, `split_snapshot_share`.
- **Depende de**: Platform, SharedKernel, `OrganizersPortV1`, `LedgerPortV1.ensureMonth`, funções `app.month_split`, `app.freeze_split_on_exit`, `app.withdraw_income_consent`, `app.delete_organizer_income_split`.
- **Usado por**: telas da Divisão, faixa de renda pendente da Início.
- **Nota de 2026-12-09**: não varrido a fundo nesta execução. A tabela `monthly_income` não existe mais no schema (a renda passou para o PersonalIncome); o IncomeSplit agora oferece uma porta usada pelo PersonalBalance (`getMyShares`, `listWaitingSplits`) e continua recusando mês futuro (`income.futureMonth` em `read-split.ts`). A faixa de renda pendente da Início saiu.

### MonthlyOverview

- **Local**: `src/monthly-overview/`
- **Responsabilidade**: resumo do mês de um organizador (desde a U4 de 261206, só "Saídas do mês", nunca entradas menos gastos), resumo com barras por categoria e janela de 6 meses, regra do mês do endereço (`resolveMonth`: mês ausente, malformado ou futuro vira o mês atual) e da seta "próximo" (`nextMonth`, hoje só usada nos testes), exportação CSV (com BOM, ordem fixa, nome de arquivo, nunca renda), totais de vários organizadores para o seletor e o topo (`getMonthExpenseTotals` com `outsideTotalCents`). Implementa `MonthlyOverviewPortV2` (o V1 fica sem uso até ser removido). Nunca lê o IncomeSplit (ADR-005).
- **Tabelas**: nenhuma própria (lê pelas portas).
- **Depende de**: `LedgerPortV2`, `CategoriesPortV1`, `OrganizersPortV1`.
- **Usado por**: Início, Resumo, Divisão (`resolveMonth`), seletor de organizador, topo do organizador, exportação.

### PersonalBalance

- **Local**: `src/personal-balance/`
- **Responsabilidade** (U4 de 261206): patrimônio inicial da pessoa (0 a R$ 99.999.999,99; mês de início fixado na primeira gravação), saldo do mês da pessoa (abertura, rendas, minha parte dos gastos, fechamento, com itens parciais enquanto uma Divisão espera), quebra por organizador e por categoria, linhas de gastos do mês, "Minha parte" de um organizador, boas-vindas adiadas. Guarda os meses passados já calculados (ADR-012, nunca o mês atual) e invalida por marca de mudança. Recusa mês futuro (`checkPanelMonth`, `checkBalanceMonth`: `month.invalid`). Implementa `PersonalBalancePortV1`, sempre só da pessoa (BR8.1). Reage a `AccountDeleted`. Linhas do mês (`expense-lines.ts`, lido por cima em 2026-12-09): valor inteiro para o que é da pessoa, parte distribuída para o dividido, **zero** para pendente, recusado, "Só de outra pessoa" e dividido com a Divisão esperando; a regra de boas-vindas (`shouldShowWelcome`) olha só fontes de renda, patrimônio inicial e "Fazer depois".
- **Tabelas**: `starting_wealth`, `balance_month_summary`, `balance_month_organizer`, `balance_dirty_log` (lidas e escritas por funções restritas, por exemplo `app.set_my_starting_wealth`, `app.my_balance_summary`, `app.save_my_balance_summary`).
- **Depende de**: `LedgerPortV2` (`getMyShareInputs`, `listMyMonthExpenses`), porta do IncomeSplit (`getMyShares`, `listWaitingSplits`), porta do PersonalIncome (rendas do mês), `OrganizersPortV1`.
- **Usado por**: Painel, "Gastos do mês", Pendências, topo do organizador na Início e no Resumo, Perfil > Rendimentos (patrimônio).

### PersonalIncome

- **Local**: `src/personal-income/`
- **Responsabilidade** (U1 e U2 de 261206, só percorrido nesta execução): fontes de renda da pessoa com valor padrão por mês, início e fim, ajustes de um mês e entradas avulsas; mês de início nunca futuro (`validateStartMonth`). Reage a `AccountDeleted`.
- **Tabelas**: `income_source`, `income_source_amount`, `income_source_adjustment`, `income_one_off`.
- **Depende de**: Platform, SharedKernel.
- **Usado por**: Perfil > Rendimentos, Painel (entradas do mês), PersonalBalance.

### Web App

- **Local**: `src/app/`, `src/proxy.ts`
- **Responsabilidade**: rotas do App Router, Server Actions finas e handlers testáveis (origem, zod, `observe`, mapeamento de `Result` para `ActionResult` com textos pt-BR), composição por requisição em `_server/` (`servicesFor`, `splitDepsFor`, `*-use-cases.ts`), telas Painel, Gastos do mês, Pendências, Boas-vindas (U4 de 261206), Início, Resumo, Divisão, Membros, Edição, Cartões e Fatura (U5 de 261206), Perfil (Rendimentos com patrimônio, Categorias, Recorrentes, Privacidade), autenticação, convite, "Antes de começar", saúde. O layout raiz (`src/app/layout.tsx`) carrega Fraunces e Inter por `next/font`, define o `viewport` (largura do aparelho, `themeColor` claro e escuro, `interactiveWidget`; detalhe abaixo, relido em 2026-12-11) e aplica o tema do cookie em `<html>`; `src/app/globals.css` importa Tailwind e os tokens. Seis telas leem o mês de `?mes=YYYY-MM` e limitam ao mês atual (ver `architecture.md`, Interação 8). O `proxy` faz correlação, origem, sessão, inatividade e aceite.
- **Layout raiz, relido em 2026-12-11**: `<html lang="pt-BR">` com as variáveis das fontes (Fraunces 500 e 600, Inter; `display: swap`) e a classe do tema do cookie; `<body>` com `bg-background text-foreground font-sans antialiased` e o `ViewportFit` antes das páginas. `metadata` só com `title: "Orçabeto"` e `description: "Seu dinheiro, em ordem. Sozinho ou junto."`. O `viewport` agora tem `interactiveWidget: "resizes-content"` e `themeColor` `#f5f4f2` (claro) e `#141416` (escuro), da paleta "Grafite e coral". Como lê `cookies()`, deixa toda página dinâmica. Relido em 2026-12-14: os metadados vêm agora de `generateMetadata` (com `metadataBase` de `APP_ORIGIN`), e o layout lê também o cookie `cookie_consent` e monta o `CookieNotice` depois das páginas enquanto o navegador não aceitou a versão atual do aviso (`needsNotice`).
- **Superfície pública** (lida a fundo em 2026-12-11, intenção 261211-sales-landing-page):
  - **`/`** (`src/app/page.tsx`): `RootPage` só chama `redirect("/painel")`; não desenha nada.
  - **`proxy`** (`src/proxy.ts`): dependências injetáveis (`ProxyDeps`: `identityOf`, `latestAcceptance`, `signOutLocal`, `secret`, `now`); exige sessão e aceite nos `PROTECTED_PREFIXES`, só sessão em `SESSION_ONLY_PATHS`; o resto passa. Detalhe por página em `api-documentation.md`, seção 3.
  - **Grupo `(auth)`** (`/entrar`, `/criar-conta`, `/recuperar-senha`): o layout põe o `AppShell` com o `BrandLockup` e a frase "Seu dinheiro, em ordem. Sozinho ou junto." no topo (`pt-12 pb-8`). `/entrar` traz `InviteBanner`, `SignInForm` (email, senha, "Reenviar link" quando cabe, "Esqueci minha senha", "Ainda não tem conta? Criar conta") e `GoogleSignIn` (formulário POST para `/auth/google`), e mostra avisos por `?link=` e `?aviso=`. `/criar-conta` traz `InviteBanner` e `SignUpForm` (email, senha com a dica "Pelo menos 8 caracteres, com letras e números", "Como você quer ser chamado?", `PolicyAcceptance` com os textos em vigor; depois de enviar, "Confira seu email" com "Reenviar link"); não oferece "Entrar com Google". `/recuperar-senha` traz o `RecoveryForm`, com o email lembrado da aba (nunca pela URL). As ações e os estados estão em `api-documentation.md`, seção 1.
  - **Textos legais** (`/termos-de-uso`, `/politica-de-privacidade`): `LegalPage` com `AppShell`, `BrandLockup`, "Voltar para Entrar" e o `LegalText` da versão em vigor (`loadLegalDocument` de `src/app/_server/legal-documents.ts`, não aberto).
  - Nota de 2026-12-13: desde o commit `4de02c7`, `/` mostra a página de apresentação ao visitante (`src/app/_landing/`, não relida além de `landing-content.ts`); a linha de `/` acima descreve 2026-12-11. Relido em 2026-12-14: `RootPage` lê a identidade (falha do Auth vira visitante, com log só do tipo do erro) e, por `rootDestination`, desenha a `LandingPage` para o visitante ou redireciona para `/painel` quem tem sessão; detalhe da apresentação abaixo.
- **Áreas da intenção 261213-pre-release-admin** (lidas a fundo em 2026-12-13):
  - **`proxy`** (`src/proxy.ts`): relido por inteiro; `PROTECTED_PREFIXES` sem `/cartoes` e `/investimentos` (fluxo e efeitos em `architecture.md`, Interação 14). Percorrido em 2026-12-14: a intenção 261213 acrescentou `/cartoes`, `/investimentos` e `/admin` à lista.
  - **Cartões e Investimentos** (`src/app/(app)/cartoes/page.tsx`, `src/app/(app)/investimentos/page.tsx`): `force-dynamic`, `getIdentity` e `redirect("/entrar")` na própria página, corpo num `Suspense` com o título e 3 linhas mudas; Cartões lê tudo numa transação (`loadCardsFor`, falha vai para `error.tsx`), Investimentos lê caixinhas e saldo com o id de correlação (`loadSavingsScreenFor`). Nenhuma das duas confere o aceite.
  - **Perfil** (`src/app/(app)/perfil/page.tsx`, `AccountItems.tsx`): cabeçalho com "Voltar" para `/inicio` e o título "Perfil"; um `dl` com Nome e Email (do perfil, ou da identidade se a leitura falhar); depois a lista `ul` dos itens registrados em ordem: Rendimentos (15), Exportar meus dados (20, formulário POST), Cartões (30, `/cartoes`), Categorias (40), Lançamentos recorrentes (50), Tema (60, grupo de rádio), Privacidade e dados (70), Sair (80, botão) e Excluir minha conta (90, diálogo). Um link de retorno ("Enviar sugestão ou relatar problema") entra como `ProfileItemV1` novo com `href` `mailto:` (ver `api-documentation.md`, seção 7). Relido em 2026-12-14: o link de retorno entrou como `FeedbackItem` (`AccountItems.tsx`, `mailto:contato@orcabeto.com.br` com assunto fixo), desenhado pela própria página logo antes de "Sair", não como item registrado; o Tema é o `ThemeItem` (`<div id="tema">` com o `ThemeSelector`), lendo o cookie `theme` no servidor.
  - **Textos da apresentação** (`src/app/_landing/landing-content.ts`): todos os textos da página pública em constantes (`LANDING_META`, `LANDING_CTA`, `LANDING_HERO`, `LANDING_SIMULATOR`, `LANDING_SHOWCASE`, `LANDING_MORE`, `LANDING_PRIVACY`, `LANDING_FAQ`, `LANDING_HELP`, `LANDING_CLOSING`, `LANDING_FOOTER`, `LANDING_LINKS`); valores de exemplo em centavos inteiros. As linhas de "Grátis" e "Brasil" estão em `code-structure.md` (Arquivos centrais para a intenção 261213-pre-release-admin).
- **Telas da intenção 261209-usability-quick-wins** (lidas a fundo em 2026-12-09):
  - **Layout do grupo `(app)`** (`src/app/(app)/layout.tsx`): só `<AppShell>`; nenhuma navegação comum. As voltas são de cada tela: `PanelLink` ("< Painel", `data-testid="panel-link"`) na Início, "Gastos do mês", Pendências e Resumo; o Perfil volta para `/inicio`; a fatura volta para `/cartoes` (`back-link`); `/cartoes` não tem volta. Mapa em `architecture.md`, Interação 11. Nota de 2026-12-11 (relido): o layout monta `<AppShell>{children}</AppShell>` e, depois dele, o `BottomNav`; as telas fora do grupo (entrar, criar conta, recuperar senha, "Antes de começar", boas-vindas, convite, textos legais) não recebem a barra.
  - **Painel** (`/painel`): cabeçalho com `BrandLockup` e atalho do Perfil, `PanelMonthNav` (sem `lastMonth`) e blocos assíncronos, cada um em `Suspense` e `BlockErrorBoundary`: saldo (com "Entradas do mês" pelo `PanelIncomeEntries`), Pendências, Cartões (`CardsBlock`, só com cartão ativo, sem ações, cada linha abre a fatura do mês do calendário), "Gastos por organizador" (`MyShareList`; a linha troca o organizador atual e abre `/inicio` no mesmo mês), "Gastos por categoria (minha parte)" e "Gastos do mês" (5 linhas e "Ver todos"). Sem `?mes=`, quem não tem renda, patrimônio nem "Fazer depois" vai para `/boas-vindas`. **Não há botão (+)** nem `QuickAdd`. Nota de 2026-12-11 (relido): o Painel agora tem os blocos "Investimentos" (`SavingsBlock`, U6) e "VR/VA" (`BenefitsBlock`, U7), cada um no seu `Suspense` e `BlockErrorBoundary`, e o (+) `PanelQuickAdd` (`fab-add`, coral, `fixed` acima do `BottomNav`), fora dos blocos; o `QuickAdd` só é baixado no primeiro toque (`next/dynamic`, `ssr: false`). O mês continua limitado ao atual (`panelMonthOf`).
  - **Gastos do mês** (`/painel/gastos`): filtros por organizador e categoria, 50 linhas por vez, rodapé `sticky bottom-0` com "Minha parte…".
  - **Início** (`/inicio`): `PanelLink`, seletor de organizador e Perfil, abas, `MonthNav` com `lastMonth`, `BalanceCard`, lista e o botão (+) `fab-add` (`fixed bottom-6 z-30`), que abre o `QuickAdd` carregado por `next/dynamic` depois da primeira pintura. Depois de gravar: o item entra na lista só se `occurredOn` for do mês mostrado, toast "Gasto registrado." com "Desfazer" e `router.refresh()`. Nota de 2026-12-11 (diferença relida): o (+) fica em `bottom-[calc(1.5rem+var(--bottom-nav-offset))]`, o `QuickAdd` recebe também os benefícios ("Pago com"), a lista mostra a marca de VR/VA (`paidWithMark`) e o toast vem de `recordedToastOf` (com "Ver fatura" e 8 s numa compra no cartão).
  - **Cartões** (`/cartoes`): título "Cartões", erro, convites recebidos (Aceitar, Recusar), `CardList` com ações por papel (Alterar, Compartilhar, Arquivar para a dona; Sair do cartão para o convidado), arquivados em `Collapsible`, "Cadastrar cartão", `CardDialog`, `CardShareDialog`, `ConfirmDialog` e `Toast`.
  - **Fatura** (`/cartoes/[cardId]/fatura?mes=`): volta "Cartões", `InvoiceMonthNav` (até o mês atual mais 24), `InvoiceSummary`, "Registrar pagamento" e "Registrar repasse", itens, pagamentos e repasses com "Apagar". Sem `?mes=`, o mês do calendário.
  - **Boas-vindas** (`/boas-vindas`, fora do grupo `(app)`, com o próprio `AppShell`): relido em 2026-12-11. A página exige identidade (sem ela, `/entrar`), é `force-dynamic` e desenha o `BrandLockup` e o `WelcomeScreen`: `WELCOME_TITLE = "Bem-vindo ao Orçabeto"` e `WELCOME_TEXT = "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto."` (texto para quem acabou de chegar, FR4.1 de 261209-usability-quick-wins), o link "Configurar rendimentos" (`/perfil/rendimentos`) e "Fazer depois" (`deferWelcomeAction`, depois `/painel`; na falha, a mensagem com o código e "Tentar de novo"). A versão anterior desta linha trazia o título "Bem-vindo ao novo Orçabeto" e o texto da mudança da renda para o perfil.
  - **Textos** (`src/app/(app)/messages.ts`): `APP_MESSAGES.recorded = "Gasto registrado."`, `RECORD_MESSAGES["category.invalid"] = "Escolha uma categoria"` (só do servidor), `CARD_TOASTS`, `LEDGER_TOASTS`; precedente de toast que nomeia outro mês: `MONTH_INCOME_TOASTS.oneOffAddedIn(month)`.
- **Mapa visual das rotas** (lido a fundo em 2026-12-14, intenção 261214-brand-identity): 32 páginas em três cascas. Nenhuma rota tem `not-found.tsx` nem `global-error.tsx`: o "não encontrado" (inclusive o 404 de `/admin` para quem não é administrador) é a página padrão do Next.js, sem marca nem tema.

  | Rota | Arquivo da tela | Casca e cabeçalho | Barra inferior |
  | --- | --- | --- | --- |
  | `/` | `page.tsx` → `_landing/LandingPage.tsx` (visitante); quem tem sessão vai a `/painel` | casca própria, sem `AppShell`: coluna de até 1200 px, grade de 12 colunas a partir de `lg` | não |
  | `/entrar`, `/criar-conta`, `/recuperar-senha` | `(auth)/entrar/SignInForm.tsx`, `criar-conta/SignUpForm.tsx`, `recuperar-senha/RecoveryForm.tsx` | `(auth)/layout.tsx`: `AppShell`, `BrandLockup` e a frase da marca | não |
  | `/termos-de-uso`, `/politica-de-privacidade` | `LegalPage.tsx` com `LegalText` | `AppShell`, `BrandLockup` e "Voltar para Entrar" | não |
  | `/antes-de-comecar`, `/boas-vindas`, `/convite`, `/auth/recuperar`, `/nova-senha` | `BeforeYouStartScreen`, `WelcomeScreen`, `AcceptInvitation` e `InvitationNotice`, `RecoveryContinue`, `NewPasswordForm` | cada `page.tsx` monta o próprio `AppShell` com `BrandLockup` | não |
  | `/painel` | `painel/page.tsx` com `PanelMonthNav`, blocos de `blocks.tsx`, `PanelIncomeEntries`, `ExpenseLines` e `PanelQuickAdd` | grupo `(app)`: `AppShell`; título `h1` "Painel" só para leitor de tela, `BrandLockup` e atalho redondo do Perfil | sim |
  | `/painel/gastos`, `/pendencias`, `/inicio`, `/resumo`, `/divisao`, `/membros` | `MonthExpensesScreen`, `PendingScreen`, `HomeScreen` (com `TransactionList`, `SpaceNotReady`), `SummaryScreen`, `SplitScreen`, `MembersScreen` (com `InviteDialog`) | grupo `(app)`; título de tela em `font-display text-[40px]`; Início com seletor de organizador e `OrganizerTabs` | sim |
  | `/cartoes`, `/cartoes/[cardId]/fatura` | `CardsScreen`, `InvoiceScreen` (com `InvoiceMonthNav`) | grupo `(app)` | sim |
  | `/investimentos`, `/vr-va` | `SavingsScreen` (com `SavingsDialogs`), `BenefitsScreen` (com `BenefitsDialogs`) | grupo `(app)`; marcam o destino Painel na barra | sim |
  | `/perfil` e `/perfil/rendimentos`, `/perfil/categorias`, `/perfil/recorrentes`, `/perfil/privacidade` | `perfil/page.tsx` com `AccountItems` e `ExportDataForm`; `IncomeSourcesScreen` (com `WealthSection`), `CategoriesScreen` (com `CategoryDialog`), `RecurringScreen`, `PrivacyScreen`; `/perfil/cartoes` só redireciona | grupo `(app)`; "Voltar" e título em `font-display text-[40px]` | sim |
  | `/lancamentos/[id]` | `EditScreen` (998 linhas) | grupo `(app)` com "Voltar" próprio | não (`showsBottomNav`) |
  | `/admin` | `AdminPanel` (seções "Funil", "Uso", "Saúde técnica" e "Série" em tabelas e listas, sem código de cliente) | grupo `(app)`; nenhuma tela leva até ela | sim (nenhum destino marcado) |

  Estados por rota: `loading.tsx` em Início, Resumo, Divisão, "Gastos do mês", Pendências, Categorias e Rendimentos (blocos `animate-pulse` no formato do conteúdo); `error.tsx` em Painel, "Gastos do mês", Pendências, Início, Resumo, Divisão, Cartões, Fatura, Investimentos, VR/VA, Categorias e Rendimentos (`ErrorState` com "Tentar de novo" e só o `digest`). Camadas fixas na base, de baixo para cima: `BottomNav` (`fixed bottom-0 z-30`), `CookieNotice` (`fixed bottom-[var(--nav-bar-height)] z-30`, só enquanto não aceito), (+) da Início e do Painel (`z-30`, acima de `--bottom-nav-offset`), `Toast` (`z-50`, `bottom-[calc(6rem+…)]`) e folhas (`z-50`, `z-[70]`, `z-[90]`).
- **Página de apresentação** (`src/app/_landing/`, lida a fundo em 2026-12-14): componente do servidor fora do `AppShell`, "editorial" pelo comentário do topo (ponto de vista em Fraunces grande, uma ideia por seção, muito espaço, sem depoimentos, preços nem contadores). Sequência: `LandingHeader` (cliente, `sticky top-0 z-20`, ganha `bg-background` e linha depois de rolar 8 px) com o `BrandLockup` reduzido, "Entrar" (`ghost`) e "Criar conta grátis" (`primary`, pílula); abertura (`h1` em `clamp(2.5rem…5.25rem)` com a palavra "justo" em `text-gold`, apoio, chamada "pílula" `h-12 rounded-full` e o `SplitSimulator` num cartão `rounded-3xl bg-card`, com dois campos de renda e um de conta, barra das partes em `bg-foreground` e `bg-gold`, metade riscada); três seções de destaque (`LANDING_SHOWCASE`, a do meio com fundo `bg-card` de ponta a ponta e o celular à esquerda), cada uma com uma captura num celular desenhado em CSS (`Phone`, `bg-(--graphite-950)`, `rounded-[2.6rem]`); "E mais" (frases em Fraunces e um celular pequeno); privacidade em tom invertido (`bg-foreground text-background`, com `--ring` trocado para continuar visível); perguntas frequentes em `<details>` com um "+" que vira "−" e o título fixo à esquerda no computador; fechamento com a mesma chamada; rodapé com o `BrandLockup`, a frase de posicionamento, os links e o ano de Brasília. O espaço de baixo soma `--bottom-nav-offset`, para o aviso de cookies não cobrir o fim. Todos os textos estão em `landing-content.ts`; as capturas em `screens/` (ver `technology-stack.md`, Marca e ativos). Teste: `LandingPage.test.tsx` (inclusive "sem caixa alta, selos, abas, passos numerados nem barra fixa") e `SplitSimulator.test.tsx`.
- **Depende de**: todos os módulos de domínio, Platform, UiKit.
- **Usado por**: navegador.

### UiKit

- **Local**: `src/ui-kit/`, `src/components/ui/`, `src/lib/`
- **Responsabilidade**: componentes do design system Orçabeto, conferidos em 2026-12-09 (AppShell e BrandLockup, Button, TextField, AmountField, BalanceCard, PersonBalanceCard, MonthNav, MonthlyBars, CategoryBars, TransactionRow, QuickAdd e seções, OwnershipChoice, OrganizerSwitcher, OrganizerTabs, SplitPanel e SplitConsent, MyShareList, PendingList, IncomeSourceForm, IncomeSourceList, MonthIncomeDialog, OneOffIncomeForm, StartingWealthForm, CardDialog, ConfirmDialog, DeleteAccountDialog, LegalDocumentDialog, PolicyAcceptance, ThemeSelector, Toast, States, BlockErrorBoundary; `IncomeDialog`, `PendingIncomeBanner` e `SplitModeSection` saíram com a intenção 261206; a U5 acrescentou CardList, CardShareDialog, InvoiceSummary, InvoiceItems e InvoiceRecordForm, e a intenção 261209-homologation-quick-wins, ViewportFit), tokens CSS (`tokens.css`), contrato de pontos de extensão (contrato 8) e registros por unidade (`registrations/u1.ts` a `u7.ts`, agregados em `extension-registry.ts`). `src/components/ui/button.tsx` (shadcn) não é importado por ninguém. Em 2026-12-11 a lista de pastas traz também `BottomNav` (intenção 261209-usability-quick-wins) e `PaidWithField` ("Pago com" VR/VA, U7 de 261206), além da memória do aparelho do registro rápido (`QuickAdd/device-memory.ts`); não há componente de página pública (cabeçalho de site, seção de destaque, rodapé, depoimentos, preços).
- **Componentes lidos a fundo em 2026-12-11 (intenção 261211-sales-landing-page)**:
  - **`AppShell`**: `mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6`, com espaço de baixo `calc(7rem + var(--bottom-nav-offset, 0px))`. É a única casca de página; pensada para o celular, centraliza uma coluna estreita também no computador.
  - **`BrandLockup`**: a marca Orçabeto como SVG embutido (`viewBox 0 0 64 64`, `size-10`): disco `--ink-900`, aro e cedilha `--gold-500`, letra `--ivory-100`, iguais nos dois temas; ao lado, "Orçabeto" em `font-display` (Fraunces) 28/34 px semibold. `aria-hidden` no desenho; o nome é texto.
  - **`Button`** e `buttonVariants` (cva): variantes `primary` (grafite), `cta` (coral, a chamada de ação), `secondary`, `outline`, `ghost`, `destructive`, `gold` (grafite com borda e texto coral, reservado a "premium", um por tela), `link`; tamanhos `default` (h-10), `sm`, `icon`, `fab`; `block` para largura total. `buttonVariants` serve para um `Link` com cara de botão (como em "Configurar rendimentos"). Regra do arquivo: uma só ação `primary` por tela.
  - **`TextField`**: rótulo, dica e erro ligados por `aria-describedby`, validação mostrada ao sair do campo (WCAG 2.1 AA).
  - **`States`**: `EmptyState`, `LoadingRows` (blocos sem pulsar com `prefers-reduced-motion`), `ErrorState` ("Não foi possível carregar." e "Tentar de novo").
  - **`PolicyAcceptance`** e **`LegalDocumentDialog`** (com `LegalText`): a caixa "Li e aceito a política de privacidade e os termos de uso" com os dois nomes como links que abrem o texto num `Dialog` do Radix sobre o formulário (Ctrl, Cmd ou Shift abre a página pública numa aba); o texto é montado como elementos React a partir dos blocos, sem HTML.
  - **`ThemeSelector`**: `RadioGroup` do Radix com "Automático", "Claro" e "Escuro", aplicado na hora em `<html>` e desfeito se o servidor não guardar.
  - **`ViewportFit`**: escreve `--app-vh` a partir de `visualViewport` e rola até o meio da área visível o campo focado dentro de um diálogo; montado pelo layout raiz em toda página.
  - **`BottomNav`** (e `destinations.ts`): barra fixa de quatro destinos (Painel, Lançamentos `/inicio`, Cartões, Perfil), `z-30`, até 480 px, com `aria-current="page"` e ícones do lucide; escondida em `/lancamentos/*`. Só aparece onde o layout do grupo `(app)` a monta.
  - **Contrato 8 e registro** (`contracts/extension-points.v1.ts`, `extension-registry.ts`): `ProfileItemV1`, `TransactionFormSectionV1`, `RowOwnershipV1`, `TransactionMarkV1`, `OrganizerTabV1`, `OrganizerSwitcherBalanceSlotV1`; o registro junta `registrations/u1.ts` a `u7.ts` e ordena por `order`. Nenhum ponto de extensão serve a páginas públicas.
- **Componentes, o que desenham e testes** (lidos em 2026-12-14, intenção 261214-brand-identity; 40 pastas de componente, mais `contracts/` e `registrations/`; 34 arquivos de teste ao lado):

  | Componente | O que desenha | Teste ao lado |
  | --- | --- | --- |
  | `AmountField` | campo de valor em reais (`inputMode="decimal"`) | sim |
  | `AppShell` (com `BrandLockup`) | a coluna de até 480 px e a assinatura da marca | não |
  | `BalanceCard` | topo do organizador em `bg-card-hero` com "Saídas do mês" e "Minha parte" | sim |
  | `BlockErrorBoundary` | erro de um bloco do Painel com "Tentar de novo" | sim |
  | `BottomNav` (com `destinations.ts`) | a barra inferior de quatro destinos | sim (dois) |
  | `Button` | as oito variantes e quatro tamanhos | em `States.test.tsx` |
  | `CardDialog` | folha de criar ou alterar cartão | não |
  | `CardList` | linhas de cartão com fatura atual e ações | não |
  | `CardShareDialog` | folha de compartilhar cartão | sim |
  | `CategoryBars` | barras por categoria em `--chart-1` a `--chart-5`, com o nome e o valor em texto | sim |
  | `ConfirmDialog` | diálogo centralizado de confirmação | sim |
  | `CookieNotice` | faixa de cookies fixa na base, acima da barra, com "Aceitar" (`Button` `primary`, `h-11`) e "Saiba mais"; publica a sua altura em `--cookie-notice-offset` | sim |
  | `DeleteAccountDialog` | "Excluir minha conta" com o campo "EXCLUIR" | sim |
  | `IncomeSourceForm`, `IncomeSourceList` | folha e lista colapsável das fontes de renda | sim |
  | `InvoiceItems`, `InvoiceRecordForm`, `InvoiceSummary` | itens, pagamento ou repasse e resumo da fatura (total em Fraunces) | não |
  | `LegalDocumentDialog` (com `LegalText`) | texto legal num diálogo; `LegalText` também nas páginas legais | sim |
  | `MonthIncomeDialog`, `OneOffIncomeForm`, `StartingWealthForm` | folhas de Rendimentos e do patrimônio inicial | sim |
  | `MonthNav` | nome do mês em Fraunces e as setas | sim |
  | `MonthlyBars` | últimos 6 meses com listras de `--chart-5` | sim |
  | `MyShareList` | "Gastos por organizador" | sim |
  | `OrganizerSwitcher` | seletor de organizador e folha de criar | sim |
  | `OrganizerTabs` | abas do organizador com borda inferior | não |
  | `OwnershipChoice`, `PaidWithField` | "De quem é" e "Pago com" no registro | sim |
  | `PendingList` | gastos pendentes e recusados | sim |
  | `PersonBalanceCard` | saldo do mês da pessoa em `bg-card-hero`, valor em 44 px, `text-gold-ink` quando negativo, esqueleto que pulsa | sim |
  | `PolicyAcceptance` | caixa de aceite com os dois textos | sim |
  | `QuickAdd` (com `sections.tsx`, `form-context.ts`, `device-memory.ts`) | folha do registro rápido | sim (dois) |
  | `SplitPanel` (com `SplitConsent`) | a Divisão do mês | sim |
  | `States` | vazio, carregando e erro | sim |
  | `TextField` | campo com rótulo, dica e erro | não |
  | `ThemeSelector` | grupo de três opções do tema | sim |
  | `Toast` | aviso na base com um link e uma ação | sim |
  | `TransactionRow` (com `category-icon.tsx`, `group-by-day.ts`) | linha de gasto com ícone de categoria lucide | sim |
  | `ViewportFit` | nada visível; ajusta `--app-vh` | sim |

  Testes que conferem aparência: `tokens.test.ts` (valores e contraste), `States.test.tsx` (classes do `Button`), `Toast.test.tsx` e `BottomNav.test.tsx` (alvo de 44 px), `PersonBalanceCard.test.tsx` (altura mínima), `TransactionRow.test.tsx` (`text-expense`, `text-muted-foreground`); o resto confere papel, nome e texto. Lista completa em `code-quality-assessment.md` (Riscos para a intenção 261214-brand-identity).
- **Diálogos e folhas** (Radix `Dialog`/`AlertDialog`), posição no celular e campos:

  | Componente | Posição no celular | Altura e rolagem | Campos |
  | --- | --- | --- | --- |
  | `QuickAdd` | folha `fixed inset-x-0 bottom-0`, z 40/50 | `max-h-[100dvh] overflow-y-auto` | valor (`AmountField`, `inputMode="decimal"`), data, organizador, descrição, cartão e parcelas |
  | `IncomeSourceForm` | folha, z 60/70 | `max-h-[100dvh] overflow-y-auto` | 3 |
  | `OneOffIncomeForm` | folha, z 80/90 (sobre o `MonthIncomeDialog`) | `max-h-[100dvh] overflow-y-auto` | 3 |
  | `StartingWealthForm` | folha, z 60/70 | `max-h-[100dvh] overflow-y-auto` | 1 |
  | `MonthIncomeDialog` | folha, z 60/70 | `max-h-[90dvh]`, corpo rolável e rodapé `sticky` | valores por fonte (`autoFocus` em um campo) |
  | `CardDialog` | folha, z 60/70 (sobre o `QuickAdd`) | sem limite nem rolagem | 2 |
  | `OrganizerSwitcher` (criar organizador) | folha, z 40/50 | sem limite nem rolagem | 1 |
  | `InviteDialog` (`src/app/(app)/membros/`) | folha, z 40/50 | sem limite nem rolagem | 1 (email) |
  | `CategoryDialog` (`src/app/(app)/perfil/categorias/`) | folha, z 40/50 | sem limite nem rolagem | 1 |
  | `ConfirmDialog` (com `DeleteAccountDialog`) | centralizado `top-1/2 -translate-y-1/2` | sem limite | 1 (`TextField` "EXCLUIR") |
  | `LegalDocumentDialog`, diálogo de escopo do `EditScreen` | centralizado | `max-h-[calc(100dvh-48px)]` no legal | nenhum |

  Nenhum deles trata o teclado virtual; o fluxo e a hipótese estão em `architecture.md`, Interação 7. Nota de 2026-12-09: o `QuickAdd` agora usa a utilidade `sheet-fit` (altura limitada à área visível acima do teclado). Nota de 2026-12-14: as 13 folhas com campos (`QuickAdd`, `CardDialog`, `CardShareDialog`, `IncomeSourceForm`, `MonthIncomeDialog`, `OneOffIncomeForm`, `OrganizerSwitcher`, `StartingWealthForm`, `SavingsDialogs`, `BenefitsDialogs`, `InviteDialog`, `CategoryDialog` e o diálogo do `EditScreen`) repetem a mesma linha de classes (`sheet-fit fixed inset-x-0 bottom-0 … mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg`), com `z-50`, `z-[70]` ou `z-[90]` escolhidos à mão, sobre uma sobreposição `bg-black/40`; nenhuma tem animação de entrada ou saída.
- **Navegação de mês**: `MonthNav` mostra o mês e as setas; "Mês anterior" sem limite, "Próximo mês" com `aria-disabled` a partir de `currentMonth` (o mês atual de São Paulo). É o mesmo componente na Início, Resumo, Divisão, Painel e Rendimentos. Nota de 2026-12-09: aceita `lastMonth` e marca "Futuro"; a Início, o Resumo e a fatura passam o limite, o Painel não.
- **Componentes da intenção 261209-usability-quick-wins** (lidos a fundo em 2026-12-09):
  - **`QuickAdd`** (`QuickAdd.tsx`, `sections.tsx`, `form-context.ts`): título "Novo gasto"; caminho mínimo valor, categoria e "Registrar"; linha "Hoje · Casa" que abre data e organizador; "Mais opções" (fechado de início, `more-options`) com as seções do contrato 8: descrição, "Repetir todo mês" e `InstallmentsSection`, que traz a escolha do cartão (`record-card`, "Sem cartão" de início, só com cartões e sem "Repetir"), a prévia "Entra na fatura de [mês]" (`record-invoice-preview`), "Parcelar no cartão", número de parcelas, "Valor total | Valor da parcela", "Total: …" e "Cadastrar outro cartão"; e "De quem é" em organizador compartilhado. `canRecord` exige valor maior que zero, total válido, valor dentro do máximo, **categoria escolhida**, não estar salvando, não estar carregando opções e, com parcelas, um cartão. O texto de ajuda (`amount-hint`) cobre só "Digite um valor", o valor máximo e "Escolha o cartão das parcelas": sem categoria (ou enquanto as opções carregam) o botão fica desativado sem dizer por quê. O botão usa `disabled` e `aria-disabled` juntos. A chave de idempotência nasce ao abrir e fica até o sucesso.
  - **`AppShell`**: coluna `max-w-[480px]`, `min-h-dvh`, `px-6 pb-28`; `BrandLockup` com as cores "Grafite e coral". (Atualizado acima em 2026-12-11: o espaço de baixo soma `--bottom-nav-offset`.)
  - **`CardList`**: linha por cartão com nome, "(seu)" ou "(de [nome])", total e situação da `currentInvoice`, "fecha dia N", texto do compartilhamento e ações opcionais; o nome é o link da fatura (`invoiceHref(card, month)` → `/cartoes/<id>/fatura?mes=<mês>`). Nada mostra a fatura aberta nem as faturas seguintes.
  - **`InvoiceSummary`**: cartão, total, situação e "fatura de [mês]", "Pago", "Falta pagar" e, com compartilhamento, parte do convidado, "Repassado", "Falta repassar" e "Parte parcial".
  - **`MyShareList`**: "Gastos por organizador" com a parte da pessoa, 5 primeiros e "Ver todos", linha "Soma", "parcial" em texto; a linha de um organizador ativo chama `onOpen`.
  - **`Toast`**: `role="status"`, `fixed bottom-24 z-50`, fecha em 5 s, **uma** ação opcional (`ToastAction`). Nota de 2026-12-11 (relido): agora também um link opcional (`ToastLink`, antes da ação), alvos de toque de 44 px e posição acima do `BottomNav` (`bottom-[calc(6rem+var(--bottom-nav-offset))]`); a duração é do chamador. Relido em 2026-12-14: o aviso em si é `bg-foreground text-background` (invertido nos dois temas), `rounded-lg shadow-card`, e aparece e some sem animação.
  - **`TransactionRow`**: ícone da categoria, título, metadados (data, organizador, categoria, autor, marcas) e valor; com `counts = false` mostra o valor sem sinal e em cor apagada; com `href`, a linha inteira é link. `expenseMarkText` dá o texto das marcas ("aguardando sua confirmação", "recusado por Ana" e outras). `group-by-day.ts` agrupa por dia ("Hoje", "Ontem", "dd/mm") e dá `monthTitle`.
- **Tema** (lido a fundo em 2026-12-14): o `ThemeSelector` (`"use client"`) recebe o valor do cookie e um `onChange` que devolve se o servidor guardou; ao escolher, troca as classes `light` e `dark` de `document.documentElement` (`applyTheme`) e chama `setThemeAction` numa transição, voltando à escolha anterior se a ação falhar. Cada opção é um `RadioGroup.Item` de 20 px com borda `border-input` e indicador `bg-primary`, rótulo de 15 px ao lado. Só o Perfil o monta (`ThemeItem`, item `theme` de ordem 60 registrado pela U7); não existe atalho de tema no cabeçalho, na barra inferior, nas páginas de conta nem na apresentação. Fluxo em `architecture.md`, Interação 16.
- **Depende de**: React, radix-ui, lucide-react, Tailwind, SharedKernel; tipos de alguns módulos.
- **Usado por**: Web App.

### Design System Reference

- **Local**: `design-system/Orçabeto/` (lido a fundo em 2026-12-14, intenção 261214-brand-identity)
- **Responsabilidade**: protótipo de design system gerado por uma ferramenta de design (`api/tokens.md` traz "@generated by the Design System type on every save and build — do not edit"; `manifest.json` lista componentes, grupos de ativos e arquivos), anterior à paleta "Grafite e coral". Não é servido nem importado pela aplicação. Contém: `README.md` (a identidade "Excelência sem ostentação": esmeralda profunda, ouro com parcimônia, papel marfim e títulos serifados; voz em segunda pessoa; regras de cor, tipografia, espaço, raio, sombra e logo; trecho de `globals.css` para o shadcn; a lista "Não faça": gradientes, emojis como ícone, vermelho para despesa, ouro em mais de um elemento por tela, Fraunces em texto pequeno); `tokens.css` e `tokens.json` (paleta esmeralda, ouro e marfim, temas por `[data-theme]`); `api/tokens.md`, `api/assets/Logos.md` e `api/components/*.md`; `assets/Logos/` com `README.md` (a moeda com "ç", assinatura em Fraunces 600, área de respiro de meio diâmetro, tamanho mínimo de 20 px) e `orcabeto-mark.svg`, `orcabeto-mark-dark.svg` e `orcabeto-mark-mono.svg` (509 bytes cada, ainda verdes e dourados); `components/` com prévias HTML de `BalanceCard`, `Button`, `Cover`, `QuickAdd` e `TransactionRow`, que carregam Fraunces e Inter de `fonts.googleapis.com` por `<link>`.
- **Depende de**: nada no código.
- **Usado por**: ninguém em tempo de execução; é a origem citada no cabeçalho de `src/ui-kit/tokens.css` e no comentário do `BrandLockup`, e a única documentação de marca do repositório.

### Database

- **Local**: `supabase/migrations/`, `supabase/config.jsonc`, `supabase/templates/`
- **Responsabilidade**: schemas `app` (dados do produto) e `private` (limitador, métricas, cotas de convite, registro das tarefas), papel `app_server`, RLS ligada e forçada em toda tabela, privilégios por coluna, funções restritas, gatilhos, pg_cron (quatro tarefas diárias em UTC). Cada unidade tem uma migração gerada pelo drizzle-kit e uma `*_security.sql` escrita à mão. Postgres 17.
- **Relido em 2026-12-13** (migrações U1, U3 e U7 de 261127): papéis em uso são só `app_server` (login da aplicação), `authenticated` (assumido dentro da transação), `anon` e `service_role` (privilégios revogados nas tabelas e funções) e o dono do banco (migrações, backup, scripts de operação e indicadores); não há papel nem coluna de administrador. O schema `private` guarda `auth_attempt`, `request_metric` (dia, rota, resultado e duração; 90 dias), `invite_quota` (a linha `app` do dia é o número de emails de convite) e `job_run_log` (uma linha por execução de tarefa, com `removed`, `pending` e `ok`, e um `check` que só aceita os quatro nomes de tarefa atuais). As tabelas do funil e o que cada uma apaga estão em `dependencies.md` (Dados do funil).
- **Depende de**: Supabase (Auth, `auth.users`, `auth.sessions`).
- **Usado por**: Platform (os dois caminhos), integração, `deliver.yml`.

### Testing Support

- **Local**: `src/testing/`, `src/platform/db/testing/`, `tests/`, `e2e/`
- **Responsabilidade**: dublês em memória de todos os repositórios e das funções SQL (`in-memory.ts`), harnesses por área (ativação, organizadores, lançamentos, divisão), Postgres falso para o caminho sem pessoa; suítes de integração por unidade contra o Supabase local (RLS, funções, concorrência, eventos, migrações, exclusão e restauração); suítes ponta a ponta por unidade (fluxos, acessibilidade com axe, teclado, desempenho) e a conferência de homologação.
- **Depende de**: Vitest, Testing Library, Playwright, Supabase local.
- **Usado por**: `npm run verify`, CI.

### Operations Scripts

- **Local**: `scripts/`, `docs/operacao/`
- **Responsabilidade**: `local-env.mjs` (`.env.local` e senha do `app_server` locais), `verify.mjs` (sete etapas de qualidade em ordem), `check-auth-config.mjs` e `apply-auth-config.mjs` (configuração do Auth pela Management API), `backup.sh` (backup criptografado da produção na máquina da pessoa), `ops-redelete.ts` (reexclui contas depois de uma restauração), `seed-demo.mjs` (conta demo só local, ainda não versionado), e os guias de operação.
- **`check-daily-indicators.mjs`, lido a fundo em 2026-12-13**: módulo ESM com funções exportadas e testáveis (`LIMITS` com `errorRatePct: 0.5`, `minUnexpected: 3`, `recordP95Ms: 600`, `minRecords: 20`; `RECORD_ROUTES`; `yesterdayInSaoPaulo`; `evaluate`; `readDay(sql, day)`; `main({env, now, connect, log, summary})`, que devolve o código de saída). Lê só agregados de `private.request_metric` e escreve linhas em pt-BR no log e no resumo do GitHub. Testado por `check-daily-indicators.test.mjs` com `node:test` e banco dublê. Fluxo completo em `architecture.md`, Interação 15.
- **Depende de**: Node 24, Supabase CLI, openssl, pg_dump.
- **Usado por**: pessoa operadora, CI e `deliver.yml`.

### CI/CD Pipelines

- **Local**: `.github/workflows/`, `.github/pull_request_template.md`, `vercel.json`
- **Responsabilidade**: `ci.yml` em todo PR para `develop` e `main` (auditoria de dependências de produção, Supabase local, `npm run verify`, gitleaks, variáveis privadas fora do pacote do navegador); `deliver.yml` em push para `develop` (homologação) e `main` (produção): migrar, publicar e conferir; `auth-config.yml` semanal para a deriva do Auth. `indicators.yml` (lido a fundo em 2026-12-13): diário às 11:00 UTC e manual, um job `producao` que só roda em `main` (`if: github.ref_name == 'main'`), `timeout-minutes: 5`, `permissions: contents: read`, Node 24, `npm ci --omit=dev`, segredo `SUPABASE_DB_PASSWORD` e variáveis `SUPABASE_PROJECT_REF` e `SUPABASE_POOLER_HOST` do ambiente `producao`; a falha da execução agendada é o alerta (email do GitHub). Percorrido em 2026-12-14: em homologação, o `deliver.yml` roda o Lighthouse de `/painel` e da fatura (só desempenho, LCP mediano até 3 s, com o cookie de aceite de cookies) e o de `/` como visitante (`lighthouserc.landing.json`: desempenho, acessibilidade, boas práticas e SEO, nota mínima 0,9 cada, mediana de 3).
- **Depende de**: GitHub Actions, ambientes `homologacao` e `producao`, Vercel CLI, Supabase CLI.
- **Usado por**: fluxo de entrega (branch curta → `develop` → `main`).

## Matriz de dependências entre componentes de domínio

| De ↓ / Para → | Organizers | Categories | Ledger | Account | IncomeSplit | MonthlyOverview |
| --- | --- | --- | --- | --- | --- | --- |
| Organizers | — | evento | porta (contagem), evento | — | evento | — |
| Categories | porta | — | porta (uso) | — | — | — |
| Ledger | porta | porta | — | porta (cartão) | — | — |
| Account | evento | — | — | evento (cartões, para si) | — | — |
| IncomeSplit | porta | — | porta (`ensureMonth`) | — | — | — |
| MonthlyOverview | porta | porta | porta | — | nunca | — |

"evento" indica que o componente publica um evento que o outro assina.

Desde a intenção 261206: PersonalBalance usa por porta o Ledger, o IncomeSplit, o PersonalIncome e o Organizers, e assina `AccountDeleted`, como o PersonalIncome; o MonthlyOverview e o Ledger falam pelas portas V2. Ninguém depende do PersonalBalance além da camada web. Desde a U5: o Ledger pede o dia de fechamento ao Cards (não mais ao Account), o Cards usa a regra de fechamento do domínio do Ledger e assina `MembershipEnded` (publicado pelo Organizers) e `AccountDeleted` (publicado pelo Account).
