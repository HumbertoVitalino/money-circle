# Estrutura do código

## Árvore principal

```text
./
├── src/
│   ├── proxy.ts                 # proxy do Next.js 16: correlação, origem, sessão, aceite
│   ├── platform/                # infraestrutura transversal
│   │   ├── db/                  # schema.ts, client.ts, person-transaction.ts, server-call.ts, errors.ts
│   │   ├── events/              # bus.ts, events.v1.ts, registry.ts, catalog.asyncapi.yaml
│   │   ├── auth/                # identity.ts, cookies.ts, supabase-server.ts, next-cookies.ts
│   │   ├── http/                # origin.ts, security-headers.ts
│   │   ├── rate-limit/          # limiter.ts, keys.ts
│   │   └── log/                 # logger.ts, observe.ts
│   ├── shared-kernel/           # money.ts, month-ref.ts, result.ts, format-brl.ts, amount-input.ts, contracts/result.v1.ts
│   ├── account/                 # domain/ (inclui theme.ts e cookie-consent.ts), application/, infrastructure/, contracts/, legal/
│   ├── organizers/              # domain/, application/, infrastructure/, contracts/
│   ├── categories/              # domain/, application/, infrastructure/, contracts/
│   ├── ledger/                  # domain/ (inclui ownership*.ts), application/, infrastructure/, contracts/ (ledger-port.v2.ts)
│   ├── cards/                   # 261206 U5: cartões, compartilhamento, fatura, pagamento e repasse (domain/, application/, infrastructure/, contracts/)
│   ├── income-split/            # domain/, application/, infrastructure/
│   ├── monthly-overview/        # domain/ (month-window.ts), application/, contracts/ (v1 sem uso, v2)
│   ├── personal-income/         # 261206 U1/U2: fontes de renda da pessoa (domain/, application/, infrastructure/, contracts/)
│   ├── personal-balance/        # 261206 U4: patrimônio inicial e saldo da pessoa (domain/, application/, infrastructure/, contracts/)
│   ├── savings/                 # 261206 U6: caixinhas, aplicar e resgatar (só percorrido em 2026-12-11)
│   ├── benefits/                # 261206 U7: VR/VA, recargas e "Pago com" (só percorrido em 2026-12-11)
│   ├── app/                     # App Router (layout.tsx com fontes, metadados, viewport, tema e aviso de cookies; globals.css)
│   │   ├── page.tsx             # "/": apresentação para o visitante, redirecionamento para /painel para quem tem sessão (relido em 2026-12-14)
│   │   ├── icon.svg             # 261211: favicon (símbolo com cores fixas)
│   │   ├── opengraph-image.tsx  # 261211: imagem de compartilhamento 1200 x 630 por next/og
│   │   ├── robots.ts, sitemap.ts # 261211: dinâmicos por VERCEL_ENV, com testes ao lado
│   │   ├── _landing/            # 261211: LandingPage, LandingHeader, SplitSimulator, landing-content.ts, public-routes.ts, root-destination.ts, screens.ts e screens/*.png
│   │   ├── LegalPage.tsx        # casca das duas páginas públicas de texto legal
│   │   ├── account-messages.ts  # textos de conta compartilhados
│   │   ├── _server/             # composição por requisição (casos de uso sobre a transação)
│   │   ├── (app)/               # telas autenticadas: painel, painel/gastos, pendencias, inicio, resumo, divisao, membros, cartoes, cartoes/[cardId]/fatura, lancamentos/[id], perfil/* (com rendimentos; perfil/cartoes redireciona para /cartoes), investimentos (U6), vr-va (U7), admin (261213); layout.tsx com AppShell e BottomNav
│   │   ├── boas-vindas/         # 261206 U4: boas-vindas antes do painel (fora do grupo (app))
│   │   ├── (auth)/              # entrar, criar-conta, recuperar-senha (layout com BrandLockup e a frase da marca)
│   │   ├── auth/                # confirmar, google, recuperar, sair (route handlers)
│   │   ├── convite/, antes-de-comecar/, nova-senha/
│   │   ├── api/saude/           # saúde geral, configuração e email
│   │   └── termos-de-uso/, politica-de-privacidade/
│   ├── ui-kit/                  # componentes, tokens.css e tokens.test.ts, contracts/extension-points.v1.ts, registrations/u1..u7.ts
│   ├── components/ui/, lib/     # gerados pelo shadcn/ui
│   └── testing/                 # dublês em memória e harnesses (só testes)
├── supabase/
│   ├── migrations/              # *_uN_*.sql (geradas) + *_uN_*_security.sql (à mão) + meta/
│   ├── config.jsonc             # stack local (Postgres 17, Auth, mail catcher)
│   └── templates/               # emails de confirmação e recuperação
├── tests/                       # integração (Vitest, Supabase local): u1..u7, u1-income..u4-balance, u5-cards, u6-savings, u7-benefits e support/
├── e2e/                         # Playwright: u1..u7, u1-income..u4-balance, u5-cards, u6-savings, u7-benefits, quick-wins, usability, landing, admin, screenshots, support/ e homologacao/
├── scripts/                     # local-env, verify, auth config, backup, ops:redelete, seed-demo, seeds de referência, Lighthouse, indicadores diários
├── docs/operacao/               # ambientes, backup, liberação, observabilidade, segredos, volta atrás
├── design-system/Orçabeto/      # protótipo do design system (tokens, previews, assets/Logos/orcabeto-mark*.svg, components/Cover); identidade verde anterior, não servido
└── .github/                     # ci.yml, deliver.yml, auth-config.yml, modelo de PR
```

Nota de 2026-12-16 (intenção 261215-keyboard-and-date): `design-system/` agora só tem o `README.md` que a declara obsoleta e aponta para `docs/marca/` (fora do conjunto varrido); a linha `design-system/Orçabeto/` da árvore descreve 2026-12-14. Em `src/ui-kit/` há pastas novas da intenção 261214, entre elas `Sheet/` (a folha comum), `Icon/` e `BrandMascot/`; em `src/app/`, `apple-icon.tsx`, `icon1.tsx`, `not-found.tsx` e `global-error.tsx`.

Nota de 2026-12-20 (intenção 261220-guided-onboarding): o layout `(auth)` e as telas "Antes de começar", "Convite", "Criar nova senha" e recuperação usam agora a moldura `EntryShell` (`src/ui-kit/AppShell/EntryShell.tsx`, com a assinatura da marca e o botão de tema), no lugar do `BrandLockup`, que ficou nas boas-vindas, no Painel, na apresentação e nos textos legais; `src/ui-kit/DateField/` é pasta nova da intenção 261215, e `e2e/` ganhou `keyboard-date/`, `u1-brand/`, `u3-shared/`, `u4-screens/` e `u5-emails/`.

Não existe pasta `public/` (verificado em 2026-12-11): a aplicação não serve nenhum arquivo estático próprio além do que o Next.js gera (`/_next/static`, fontes do `next/font`). Também não há, em `src/app/`, `favicon.ico`, `icon.*`, `apple-icon.*`, `opengraph-image.*`, `robots.ts`, `sitemap.ts` nem `manifest.ts`. Nota de 2026-12-14: `public/` continua não existindo, mas a intenção 261211 acrescentou em `src/app/` o `icon.svg`, o `opengraph-image.tsx`, o `robots.ts` e o `sitemap.ts`; continuam faltando `favicon.ico`, `apple-icon.*` e `manifest.ts`. As capturas da apresentação são importadas pelo código (`src/app/_landing/screens.ts`) e servidas por `next/image`. Nota de 2026-12-16: `apple-icon.tsx` existe; `manifest.ts` continua faltando (o produto não é instalável como aplicativo, o que importa para o teclado: ver `architecture.md`, Interação 18).

## Organização por módulo de domínio

Cada módulo segue o mesmo esqueleto (organização por funcionalidade, não por camada global):

| Pasta | Classificação | Papel |
| --- | --- | --- |
| `domain/` | Service/UseCase puro e Model | Regras como funções puras que devolvem `Result`; sem I/O. |
| `application/` | Service/UseCase | Casos de uso que recebem dependências injetadas (repositórios, portas, `now`, `publish`) e rodam dentro de uma transação da pessoa. Inclui as reações a eventos (`on-*.ts`) e a implementação da porta do módulo (`*-port.ts`). |
| `infrastructure/` | Repository/DAO | Repositórios Drizzle criados sobre `PersonTx` (`createXRepository(tx)`), SQL cru quando os privilégios por coluna exigem listar só as colunas permitidas, e chamadas às funções restritas. |
| `contracts/` | Model (contrato) | Interfaces `*PortV1` versionadas, consumidas pelos outros módulos. |

Tamanho aproximado (linhas sem testes) e arquivos de teste por módulo, recontados em 2026-12-09 no commit `03d7278` (não recontados no commit `5a798c4`; entre os dois, 134 arquivos de `src/` mudaram, com o módulo `src/cards/` novo):

| Módulo | Linhas | Arquivos de teste |
| --- | --- | --- |
| `src/app` | 14.002 | 36 |
| `src/ui-kit` | 6.272 | 25 |
| `src/ledger` | 3.959 | 16 |
| `src/testing` | 3.412 | 0 (é suporte) |
| `src/platform` | 2.592 | 12 |
| `src/personal-balance` | 1.620 | 11 |
| `src/organizers` | 1.606 | 8 |
| `src/account` | 1.446 | 19 |
| `src/personal-income` | 1.272 | 6 |
| `src/income-split` | 1.188 | 7 |
| `src/monthly-overview` | 676 | 8 |
| `src/categories` | 637 | 5 |
| `src/shared-kernel` | 487 | 7 |

Nota de 2026-12-14: `src/ui-kit/` tem agora 34 arquivos de teste (40 pastas de componente); as linhas não foram recontadas. Nota de 2026-12-16: `src/ui-kit/QuickAdd/QuickAdd.tsx` tem 785 linhas na árvore de trabalho (U4 de 261214, sem commit), `Sheet.tsx` 152 e `ViewportFit.tsx` 66.

## Classificação dos arquivos

| Categoria | Onde |
| --- | --- |
| Model/Entity | `src/platform/db/schema.ts` (todas as tabelas do schema `app`), tipos de registro nos repositórios, `src/*/contracts/*.v1.ts`, `src/platform/events/events.v1.ts` |
| Controller/Handler | `src/app/**/actions.ts` e `*-actions.ts` (Server Actions finas), `src/app/**/*-handlers.ts` (validação zod, origem, `observe`, mapeamento de `Result`), `src/app/**/route.ts` |
| Service/UseCase | `src/*/application/*.ts`, `src/*/domain/*.ts`, `src/app/_server/*-use-cases.ts` (composição) |
| Repository/DAO | `src/*/infrastructure/*-repository.ts`, `src/ledger/infrastructure/ledger-cleanup.ts`, `src/income-split/infrastructure/split-repository.ts`, `src/account/legal/read-document.ts` (lê do disco só versões do catálogo) |
| Utility/Helper | `src/shared-kernel/*`, `src/app/(app)/messages.ts` (textos pt-BR), `src/app/(auth)/messages.ts` (textos de cadastro e entrada), `src/account/legal/markdown.ts` (subconjunto de Markdown dos textos legais, transformado em dados, nunca em HTML), `src/ui-kit/TransactionRow/group-by-day.ts`, `src/ui-kit/BalanceCard/balance-text.ts` |
| Configuration | arquivos da raiz, `supabase/config.jsonc`, `src/platform/http/security-headers.ts`, `src/ui-kit/extension-registry.ts`, `src/account/legal/catalog.ts` (versões e datas de vigência) |
| Middleware | `src/proxy.ts`, `src/platform/log/observe.ts`, `src/platform/http/origin.ts`, `src/platform/rate-limit/` |
| Test | `src/**/*.test.ts(x)`, `tests/integration/**`, `e2e/**`, `scripts/*.test.mjs`, `src/testing/**`, `src/platform/db/testing/fake-postgres.ts` |
| Migration | `supabase/migrations/*.sql` e `meta/*.json` |
| Static/Asset | `src/app/globals.css`, `src/ui-kit/tokens.css`, `src/account/legal/**/*.md`, `supabase/templates/*.html`, `design-system/**` (não servido pela aplicação); a marca usada nas telas é um SVG embutido em `src/ui-kit/AppShell/AppShell.tsx` (`BrandLockup`). Desde a intenção 261211 (lido em 2026-12-14): `src/app/icon.svg`, `src/app/opengraph-image.tsx` (imagem gerada) e `src/app/_landing/screens/*.png` |

## Padrões de código recorrentes

- **`Result<T>`** (contrato 7) em todo o domínio: `ok(value)` ou `fail(code, reason, fields?)`, com `reason` como chave estável e sem dado pessoal. Exceções ficam para defeitos (dependência faltando, resposta inesperada do banco).
- **Injeção de dependências por objeto** (`deps`), inclusive `now` e `newId`, o que permite testes de unidade sobre os dublês em memória.
- **Composição por requisição** em `src/app/_server`: `servicesFor(tx, personId)` cria repositórios e portas sobre a mesma transação; `splitDepsFor` acrescenta os do IncomeSplit.
- **Server Action fina → handler testável**: a ação só junta `requestMeta`, cookies e identidade; o handler faz o resto e é testado sem Next.js. O mesmo vale para o `proxy` (`handleProxy(request, deps)` com `ProxyDeps` injetáveis).
- **Observabilidade padronizada**: `observe(route, …)` registra uma linha de log sem dados pessoais e a métrica `private.record_metric` depois da resposta; `reportCount` para contagens (meses garantidos, meses congelados).
- **Pontos de extensão por unidade**: abas (`OrganizerTabV1` com `visibleWhen`), itens do Perfil (`ProfileItemV1`), seções do formulário (`TransactionFormSectionV1`) e marcas (`TransactionMarkV1`) em `src/ui-kit/registrations/uN.ts`, agregados em `extension-registry.ts`.
- **Rastreabilidade em comentário**: cabeçalho de cada arquivo cita a unidade e as regras (BR, FR, NFR, ADR) que implementa.
- **Nomes**: código e comentários em inglês; textos de interface em pt-BR; pastas de componentes em PascalCase; tokens e assets em kebab-case.
- **Telas do App Router** (verificado em 2026-12-09 nas pastas da intenção 261209-usability-quick-wins): `page.tsx` assíncrono no servidor (`getIdentity`, `redirect("/entrar")`, `force-dynamic`, `orSessionEnded`), um `*Screen.tsx` cliente que recebe as Server Actions por props (o que deixa o componente testável com dublês) e `error.tsx` com "Tentar de novo" e só o `digest`. O Painel divide a página em blocos assíncronos, cada um no seu `Suspense` e `BlockErrorBoundary`; a fatura e o Painel não têm `loading.tsx` de propósito (primeira parte da resposta, NFR1.40 e NFR1.52).
- **Páginas públicas** (verificado em 2026-12-11): cada `page.tsx` exporta `metadata` só com `title` no formato "Tela · Orçabeto"; o formulário é um componente cliente que recebe as Server Actions por props (`SignInForm`, `SignUpForm`, `RecoveryForm`), guarda o que foi digitado depois de qualquer falha, valida ao sair do campo e leva `data-testid` em todo elemento interativo. Os textos ficam em `messages.ts` do grupo, e o domínio devolve só chaves (`email.invalid`, `password.weak`).
- **Estilo dos componentes** (verificado em 2026-12-14): classes do Tailwind escritas direto no JSX, juntadas por `cn`; variantes só no `Button` (`cva`); cores sempre por classes semânticas (`bg-card`, `text-muted-foreground`, `bg-gold`) ou, nas exceções, por `bg-(--token)`; tamanhos de texto em pixels arbitrários (`text-[15px] leading-[22px]`); nenhum arquivo CSS por componente, nenhum CSS-in-JS. Componentes de cliente marcados com `"use client"`; ícones do lucide com `aria-hidden`; alvos de toque com `min-h-11 min-w-11`; `data-testid` em todo elemento que os testes tocam. Nota de 2026-12-16: nos arquivos relidos, o texto usa a escala `type-*` (por exemplo `type-body`, `type-label`, `type-sheet`) em vez de pixels; o estilo de campo foi juntado em `FIELD_CONTROL` (`src/ui-kit/TextField/TextField.tsx` L9 e L10, na árvore de trabalho), que o campo de data do `QuickAdd` ainda não usa (ver `component-inventory.md`, UiKit, "Campos de data").
- **Folhas** (verificado em 2026-12-16): toda folha com campos passa pelo `Sheet` comum (`src/ui-kit/Sheet/Sheet.tsx`) com `title`, `testId`, `footer` opcional, `stackLevel` (0 a 2) e `returnFocus`; o corpo é rolável e o rodapé fica fora dele. Ver `component-inventory.md` (UiKit, "Folha comum, teclado e data"). Nota de 2026-12-20: ganhou `initialFocus` (`"field"`, o padrão, ou `"sheet"`, sem foco em campo, usado pelo `QuickAdd`).

## Arquivos centrais para a intenção 261220-guided-onboarding

| Assunto | Arquivos |
| --- | --- |
| Cadastro e entrada | `src/app/(auth)/criar-conta/SignUpForm.tsx` (formulário L110 a L183, "Confira seu email" L73 a L94), `src/app/(auth)/entrar/SignInForm.tsx` (Google L127 e L148 a L156), `src/app/(auth)/actions.ts` (destino com convite L72), `src/app/(auth)/auth-handlers.ts`, `src/app/(auth)/InviteBanner.tsx` |
| Confirmação e Google | `src/app/auth/confirmar/confirm.ts` (L35 a L92), `src/app/auth/confirmar/convite/[codigo]/route.ts`, `src/app/auth/google/google.ts` (destino L70) |
| Aceite legal | `src/app/antes-de-comecar/BeforeYouStartScreen.tsx` (destino L59), `src/proxy.ts` (`PROTECTED_PREFIXES` L47 a L64, desvio L202 a L204) |
| Boas-vindas | `src/app/boas-vindas/WelcomeScreen.tsx` (textos L20 a L22, botões L65 a L82), `src/personal-balance/domain/welcome.ts` (regra L14 a L16), `src/app/(app)/painel/page.tsx` (desvio L79 a L82), `src/app/(app)/balance-actions.ts` (`deferWelcomeAction`) |
| Criar organizador | `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.tsx` (dica L236 a L243, "Criar organizador" L253 a L268), `src/app/(app)/SwitchArea.tsx` (depois de criar L71 a L74), `src/app/(app)/ScreenHeader.tsx` (pílula L78 a L87), `src/organizers/application/manage-organizers.ts` |
| Convidar | `src/app/(app)/membros/MembersScreen.tsx` (pendentes L251 a L293, botão L295 a L307), `src/app/(app)/membros/InviteDialog.tsx` (L61 a L111), `src/organizers/application/invitations.ts`, `src/organizers/infrastructure/invitation-mailer.ts` (texto L114 a L153) |
| Aceitar | `src/app/convite/` (`page.tsx` L21 a L40, `AcceptInvitation.tsx`, `InvitationNotice.tsx`, `invite-handlers.ts`, `invite-cookie.ts`) |
| Telas vazias | `src/app/(app)/inicio/TransactionList.tsx` (L49 a L66), `src/ui-kit/PersonBalanceCard/PersonBalanceCard.tsx` (L65 e L185 a L197), `src/app/(app)/painel/blocks.tsx`, `src/ui-kit/PendingList/PendingList.tsx` (L87 e L221 a L240) |
| Textos | `src/app/(app)/messages.ts` (`ORGANIZER_MESSAGES`, `ORGANIZER_TEXTS`, `INVITATION_NOTICES`, `membersSentence`, L404 a L456), `src/app/(auth)/messages.ts`, `src/app/account-messages.ts` |
| Banco | `supabase/migrations/20261129205800_u3_organizers_security.sql` (criar L132, aceitar L193, cota L492, prévia L552), `supabase/migrations/20261207183808_u4_personal_balance.sql` (marca L41 e L95 a L181) |

Os testes que fixam o fluxo estão em `code-quality-assessment.md` (Testes e cobertura).

## Arquivos centrais para a intenção 261215-keyboard-and-date

Nota de 2026-12-20: as linhas citadas abaixo são de 2026-12-16; o commit `d290546` mexeu em todos esses arquivos e acrescentou `src/ui-kit/DateField/`.

| Assunto | Arquivos |
| --- | --- |
| Folha comum | `src/ui-kit/Sheet/Sheet.tsx` (`FIELD` L50 e L51, `onOpenAutoFocus` L95 a L102, classes de posição L108 a L113, corpo rolável L133 a L139, rodapé L140 a L146), `src/ui-kit/Sheet/Sheet.test.tsx` (L79, foco no primeiro campo) |
| Teclado e viewport | `src/ui-kit/ViewportFit/ViewportFit.tsx` (`reveal` L22 a L25, `resize` L42 a L45, `focusIn` L47 a L52, `SCROLL_FALLBACK_MS` L16), `src/ui-kit/ViewportFit/ViewportFit.test.tsx`, `src/app/layout.tsx` (`generateViewport` L46 a L60, `<ViewportFit />` L75), `src/app/globals.css` (`sheet-fit` L129 a L133, `motion-sheet` L186 a L189 e L231 a L236, movimento reduzido L275 a L283), `src/ui-kit/tokens.css` (`--motion-*` L115 e L116, `--layer-*` L129 a L133) |
| Registro rápido | `src/ui-kit/QuickAdd/QuickAdd.tsx` (`maxDate` L198 a L200, `startDate` L260, `date` e `contextOpen` L277 e L278, `contextLabel` L515, `Sheet` L518 a L525, `AmountField` L582 a L592, botão "Hoje · [organizador]" L642 a L653, data L702 a L715, organizador L716 a L731, "Mais opções" L736 a L756), `src/ui-kit/QuickAdd/sections.tsx` (`DescriptionField` L60 a L96), `src/ui-kit/AmountField/AmountField.tsx` (L58 a L64, `inputMode="decimal"`), `src/ui-kit/TransactionRow/group-by-day.ts` (`dayLabel` L10 a L14), `src/ui-kit/QuickAdd/QuickAdd.test.tsx` (L277 a L284, L361 a L366) |
| Quem abre o registro rápido | `src/app/(app)/inicio/HomeScreen.tsx` (`openQuickAdd` L196 a L199, (+) L278 a L288), `src/app/(app)/painel/PanelQuickAdd.tsx` (`openForm` L128 a L166, botão L229 a L259); "Lançar gasto" do VR/VA pelo mesmo `PanelQuickAdd` |
| Outros campos de data | `src/app/(app)/lancamentos/[id]/EditScreen.tsx` (`maxDate` L191 a L193, `edit-date` L726 a L740), `src/ui-kit/InvoiceRecordForm/InvoiceRecordForm.tsx` (L106 a L117), `src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx` (≈L192 a L197), `src/app/(app)/investimentos/SavingsDialogs.tsx` (L289 a L295), `src/app/(app)/vr-va/BenefitsDialogs.tsx` (L291 a L297) |
| Testes ponta a ponta tocados (fora do conjunto varrido, só nomes) | `e2e/quick-wins/keyboard.spec.ts` (teclado emulado por 412 x 400), `e2e/quick-wins/future-months.spec.ts`, `e2e/u4/a11y-keyboard.spec.ts`, `e2e/u4/record.spec.ts`, `e2e/u4/recurring.spec.ts`, `e2e/u4-screens/profile.spec.ts`, `e2e/u5/summary.spec.ts`, `e2e/u5-cards/purchase.spec.ts`, `e2e/u7-benefits/benefits.spec.ts`, `e2e/usability/quick-wins.spec.ts` |

## Arquivos centrais para a intenção 261214-brand-identity

| Assunto | Arquivos |
| --- | --- |
| Paleta e tokens | `src/ui-kit/tokens.css` (cores cruas L16 a L30, claro L32 a L77, escuro do aparelho L80 a L111, `.dark` L113 a L143), `src/ui-kit/tokens.test.ts` (valores claros L93 a L103, escuros L105 a L115, pares de contraste, verdes proibidos), `src/app/globals.css` (`@theme inline` L19 a L60, `sheet-fit` L65 a L69, deslocamentos L78 a L87, foco, movimento reduzido L105 a L113) |
| Fontes e metadados | `src/app/layout.tsx` (Fraunces e Inter L14 a L25, `generateMetadata`, `viewport.themeColor` L45 a L48, classe do tema em `<html>`, `ViewportFit`, `CookieNotice`) |
| Tema | `src/account/domain/theme.ts`, `src/ui-kit/ThemeSelector/ThemeSelector.tsx` e teste, `src/app/(app)/perfil/page.tsx` (`ThemeItem`), `src/app/(app)/perfil/account-actions.ts` (`setThemeAction`), `src/app/(app)/perfil/account-handlers.ts` (`handleSetTheme`), `src/ui-kit/registrations/u7.ts` (item `theme`, ordem 60), `e2e/u7/a11y-keyboard.spec.ts` (L139 a L161) |
| Marca | `src/ui-kit/AppShell/AppShell.tsx` (`BrandLockup` L20 a L38 e assinatura), `src/app/icon.svg`, `src/app/opengraph-image.tsx` (L30 a L48), `src/app/(auth)/layout.tsx` (frase da marca), `design-system/Orçabeto/assets/Logos/` |
| Cascas e navegação | `src/ui-kit/AppShell/AppShell.tsx` (`AppShell`), `src/app/(app)/layout.tsx`, `src/ui-kit/BottomNav/BottomNav.tsx` e `destinations.ts`, `src/ui-kit/CookieNotice/CookieNotice.tsx`, `src/ui-kit/Toast/Toast.tsx`, `src/app/LegalPage.tsx`, `page.tsx` próprios de `antes-de-comecar`, `auth/recuperar`, `boas-vindas`, `convite`, `nova-senha` |
| Componentes de base | `src/ui-kit/Button/Button.tsx` (variantes e tamanhos), `src/ui-kit/TextField/TextField.tsx`, `src/ui-kit/AmountField/AmountField.tsx`, `src/ui-kit/States/States.tsx`, `src/ui-kit/MonthNav/MonthNav.tsx`, `src/ui-kit/BalanceCard/`, `src/ui-kit/PersonBalanceCard/`, `src/ui-kit/TransactionRow/` (com `category-icon.tsx`), `src/ui-kit/CategoryBars/`, `src/ui-kit/MonthlyBars/`, `src/components/ui/button.tsx` (sem uso) |
| Folhas e diálogos | as 13 folhas listadas em `component-inventory.md` (UiKit, "Diálogos e folhas"), `src/ui-kit/ConfirmDialog/`, `src/ui-kit/LegalDocumentDialog/`, `src/ui-kit/ViewportFit/` |
| Apresentação | `src/app/_landing/LandingPage.tsx` (439 linhas; `Phone` L57 a L64, abertura L125, chamada L109), `LandingHeader.tsx`, `SplitSimulator.tsx`, `landing-content.ts`, `screens.ts` e `screens/*.png`, `LandingPage.test.tsx` (L70, L132, L219), `SplitSimulator.test.tsx`, `e2e/landing/landing.spec.ts`, `e2e/screenshots/landing-screens.spec.ts`, `playwright.screenshots.config.ts`, `lighthouserc.landing.json` |
| Telas do grupo `(app)` | cada `*Screen.tsx` e `page.tsx` listado em `component-inventory.md` (Web App, "Mapa visual das rotas"); `src/app/(app)/painel/blocks.tsx`, `PanelQuickAdd.tsx`, `src/app/(app)/admin/AdminPanel.tsx`; os `loading.tsx` e `error.tsx` de cada rota |
| Restrições do navegador | `src/platform/http/security-headers.ts` e teste, `next.config.ts`, `src/proxy.ts` (`config.matcher`), `e2e/u1/privacy.spec.ts` |
| Emails com a marca | `src/organizers/infrastructure/invitation-mailer.ts`, `supabase/templates/confirmation.html`, `supabase/templates/recovery.html`, `scripts/apply-auth-config.mjs` (aplica os modelos por ambiente) |

Nota de 2026-12-16: os números de linha desta tabela são de 2026-12-14; em `globals.css` e `layout.tsx` eles mudaram com a U3 e a U4 de 261214 (os atuais da folha e do viewport estão na tabela de 261215 acima), e a pasta `design-system/Orçabeto/` não existe mais.

## Arquivos centrais para a intenção 261213-pre-release-admin

| Assunto | Arquivos |
| --- | --- |
| Proteção de rotas | `src/proxy.ts` (`PROTECTED_PREFIXES` L47 a L59, `SESSION_ONLY_PATHS` L63, `matches` L86 a L88, `handleProxy` com `ProxyDeps` injetáveis), `src/proxy.test.ts` (padrão de teste de `/vr-va`, L173 a L177), `src/account/domain/session-meta.ts` (`IDLE_LIMIT_MS` de 720 h, `REWRITE_AFTER_MS` de 1 h, `decideSessionMeta`), `src/account/legal/catalog.ts` (`currentVersions`), `src/app/_server/request.ts` (`ACCEPTANCE_PENDING_HEADER`), `src/app/(app)/cartoes/page.tsx` e `src/app/(app)/investimentos/page.tsx` (só `getIdentity`), `tests/integration/u7/server.test.ts` (`proxyGet`) |
| Item novo no Perfil | `src/app/(app)/perfil/page.tsx` (itens de `profileItems()` sem o `account`; quatro ids viram controles, o resto vira `Link` com `data-testid="profile-item-<id>"`), `src/ui-kit/extension-registry.ts` (`PROFILE_ITEMS`, ordenado por `order`), `src/ui-kit/registrations/u1.ts` a `u7.ts` (ordens em uso: 10, 15, 20, 30, 40, 50, 60, 70, 80, 90), `src/ui-kit/contracts/extension-points.v1.ts` (`ProfileItemV1`); precedente de `mailto:` em `src/app/(app)/perfil/privacidade/PrivacyScreen.tsx` L68 e `src/app/_landing/LandingPage.tsx` L338, os dois com `PRIVACY_CONTACT_EMAIL` |
| Textos da apresentação | `src/app/_landing/landing-content.ts` ("Grátis": `LANDING_META` L11, L13 e L15, `LANDING_CTA` L19 e L22, FAQ `custo` L185; "Brasil": `LANDING_META`, `LANDING_PRIVACY` fato `brasil` L160 e L161, FAQ `seguranca` L191), `src/app/_landing/LandingPage.test.tsx` (lê os mesmos textos) |
| Indicadores e funil | `scripts/check-daily-indicators.mjs` (`LIMITS`, `RECORD_ROUTES`, `yesterdayInSaoPaulo`, `evaluate`, `readDay`, `main` com `connect` injetável), `scripts/check-daily-indicators.test.mjs` (`node --test`, rodado pelo `ci.yml` L54), `.github/workflows/indicators.yml`, `docs/operacao/observabilidade.md` (tabela "Indicadores do dia"); tabelas e funções do funil em `dependencies.md` (Dados do funil) |
| Acesso ao banco | `src/platform/db/client.ts` (pool único, `DATABASE_URL`), `src/platform/db/person-transaction.ts` (caminho 1), `src/platform/db/server-call.ts` (caminho 2, `ServerFunctions`), `eslint.config.mjs` (`DB_PATH_FILES`, L7 a L34), `supabase/migrations/20261128211700_u1_security.sql` (papel `app_server`, schema `private`, `request_metric`), `supabase/migrations/20261204011300_u7_account_security.sql` (`private.job_run_log` e as quatro tarefas do `pg_cron`) |

## Arquivos centrais para a intenção 261211-sales-landing-page

| Assunto | Arquivos |
| --- | --- |
| Entrada pública e redirecionamentos | `src/app/page.tsx` (`redirect("/painel")`), `src/proxy.ts` (`PROTECTED_PREFIXES`, `SESSION_ONLY_PATHS`, `config.matcher`), `src/app/(auth)/actions.ts` (destino depois de entrar), `src/app/(auth)/auth-handlers.ts` (`landingAfterSignIn`) |
| Casca, metadados e marca | `src/app/layout.tsx` (`metadata`, `viewport`, fontes, tema), `src/app/(auth)/layout.tsx` (frase "Seu dinheiro, em ordem. Sozinho ou junto."), `src/ui-kit/AppShell/AppShell.tsx` (`AppShell`, `BrandLockup`), `src/app/globals.css`, `src/ui-kit/tokens.css`, `src/ui-kit/Button/Button.tsx` (variantes `primary`, `cta`, `outline`, `link`; `buttonVariants` para links com cara de botão); fora do código servido: `design-system/Orçabeto/assets/Logos/` e `components/Cover/preview.html` |
| Segurança do navegador | `src/platform/http/security-headers.ts` e o teste ao lado, `next.config.ts` (`headers()`, `poweredByHeader: false`), `e2e/u1/privacy.spec.ts` (nenhum pedido a outro domínio durante o uso) |
| Conferências da entrega que tocam páginas públicas | `.github/workflows/deliver.yml` (os dois textos legais respondem 200 sem sessão; `/auth/google/retorno` leva a `/entrar`; Lighthouse só de `/painel` e da fatura, `scripts/lighthouse-landed.mjs`) |
| Cadastro a partir da página | `src/app/(auth)/criar-conta/page.tsx` e `SignUpForm.tsx`, `src/ui-kit/PolicyAcceptance/`, `src/ui-kit/LegalDocumentDialog/`, `src/app/(auth)/InviteBanner.tsx`, `src/app/(auth)/messages.ts` |
| Textos legais e vendas | `src/account/legal/catalog.ts` (`LEGAL_DOCUMENTS`, `LEGAL_DOCUMENT_PATHS`, `currentVersions`), `src/account/legal/terms/2026-12-v1.md` ("sem custo"), `src/account/legal/privacy-policy/2026-12-v2.md`, `src/account/legal/seed-versions.test.ts` (com `scripts/seed-reference-versions.mjs`, fora do conjunto varrido), `src/app/LegalPage.tsx`, `src/app/termos-de-uso/page.tsx`, `src/app/politica-de-privacidade/page.tsx` |
| Primeiros passos depois do cadastro | `src/app/boas-vindas/page.tsx` e `WelcomeScreen.tsx` (`WELCOME_TITLE`, `WELCOME_TEXT`) |

## Arquivos centrais para a intenção 261209-usability-quick-wins

| Assunto | Arquivos |
| --- | --- |
| Confirmação do registro e fatura (pedido 1) | `src/ui-kit/QuickAdd/QuickAdd.tsx` (`invoicePreview`, `previewOf`, `onRecorded`), `src/app/(app)/inicio/HomeScreen.tsx` (`onRecorded`, toast, `undoButton`), `src/ui-kit/Toast/Toast.tsx` (uma ação), `src/app/(app)/messages.ts` (`APP_MESSAGES.recorded`; precedente `MONTH_INCOME_TOASTS.oneOffAddedIn`), `src/app/_server/use-cases.ts` (`toItems`, `recordTransactionFor`), `src/ledger/application/record-transaction.ts` (primeira parcela), `src/ui-kit/CardList/CardList.tsx` (`invoiceHref`), `src/cards/domain/invoice-month.ts` |
| Fatura aberta e comprometido à frente (pedido 1) | `src/ui-kit/CardList/CardList.tsx` (`currentInvoice`), `src/ui-kit/InvoiceSummary/InvoiceSummary.tsx`, `src/app/(app)/painel/blocks.tsx` (`CardsBlock`), `src/app/(app)/cartoes/CardsScreen.tsx`, `src/app/(app)/cartoes/[cardId]/fatura/page.tsx` e `InvoiceMonthNav.tsx`, `src/cards/contracts/cards-port.v1.ts` (`CardV1.currentInvoice`), `src/cards/application/cards-port.ts` (`toCardV1`), `src/cards/infrastructure/card-repository.ts`; no banco, `app.my_cards()` e `app.card_invoice` (`supabase/migrations/20261209091739_u5_shared_cards.sql`) |
| Meses futuros no Painel (pedido 1) | `src/app/(app)/painel/panel-month.ts` (`panelMonthOf`, `panelHref`), `src/app/(app)/painel/PanelClient.tsx` (`PanelMonthNav`), `src/ui-kit/MonthNav/MonthNav.tsx` (`lastMonth`), `src/app/_server/use-cases.ts` (`futureLimit`), `src/personal-balance/application/month-computation.ts` (`checkPanelMonth`, fora do conjunto varrido) |
| "+" no Painel (pedido 3) | `src/app/(app)/painel/page.tsx`, `src/app/(app)/inicio/HomeScreen.tsx` (`loadQuickAdd`, `fab-add`, props do `QuickAdd`), `src/app/(app)/inicio/page.tsx`, `src/app/_server/use-cases.ts` (`loadHomeFor`, `HomeData`), `src/app/_server/ledger-use-cases.ts` (`RecordOptions`), `src/app/(app)/actions.ts` (`recordTransactionAction` e revalidações), `src/app/(app)/painel/first-part.test.ts` |
| Navegação inferior (pedido 4) | `src/app/(app)/layout.tsx`, `src/ui-kit/AppShell/AppShell.tsx`, `src/app/(app)/PanelLink.tsx` e seus usuários (Início, "Gastos do mês", Pendências, Resumo), `src/app/(app)/cartoes/CardsScreen.tsx`, `src/app/(app)/perfil/page.tsx`, `src/ui-kit/registrations/u1.ts` (aba "Lançamentos" em `/inicio`) e `u4.ts` (item "Cartões"); camadas fixas: `HomeScreen.tsx` (`fab-add`), `Toast.tsx`, `painel/gastos/MonthExpensesScreen.tsx` (rodapé `sticky`), `QuickAdd.tsx` |
| Boas-vindas (pedido 5) | `src/app/boas-vindas/WelcomeScreen.tsx` (`WELCOME_TITLE` e texto), `src/app/boas-vindas/page.tsx`, `src/app/_server/personal-balance-use-cases.ts` (`shouldShowWelcomeFor`), `e2e/u4-balance/welcome.spec.ts` |
| Motivo do "Registrar" desativado (pedido 6) | `src/ui-kit/QuickAdd/QuickAdd.tsx` (`canRecord`, `hint`, `amount-hint`), `src/app/(app)/messages.ts` (`RECORD_MESSAGES["category.invalid"]`) |
| Cartão à vista no registro (pedido 7) | `src/ui-kit/QuickAdd/sections.tsx` (`InstallmentsSection`, `record-card`), `src/ui-kit/QuickAdd/QuickAdd.tsx` (`moreOpen`, `cardId`), `src/ui-kit/QuickAdd/form-context.ts`, `src/ui-kit/registrations/u4.ts` (seções), `e2e/homologacao/entrega.spec.ts`, `e2e/u5-cards/purchase.spec.ts` |
| "R$ 0,00" no Painel (pedido 9) | `src/app/(app)/painel/ExpenseLines.tsx`, `src/ui-kit/TransactionRow/TransactionRow.tsx` (`expenseMarkText`, `counts`), `src/personal-balance/domain/expense-lines.ts`, `src/personal-balance/contracts/personal-balance-port.v1.ts` (`MonthExpenseLineV1`) |

Nota de 2026-12-11: a navegação inferior do pedido 4 ficou em `src/ui-kit/BottomNav/` (`BottomNav.tsx`, `destinations.ts` e testes), com a altura reservada por `--bottom-nav-offset` em `src/app/globals.css`; o (+) do Painel (pedido 3) em `src/app/(app)/painel/PanelQuickAdd.tsx`, com `panelRecordContextAction` e a memória do aparelho `src/ui-kit/QuickAdd/device-memory.ts`; o toast da fatura (pedido 1) em `src/app/(app)/recorded-toast.ts` e no `link` do `Toast`.

## Arquivos centrais para a intenção 261209-homologation-quick-wins (histórico)

| Assunto | Arquivos |
| --- | --- |
| Paleta e temas | `src/ui-kit/tokens.css` (valores claro, escuro do aparelho e `.dark`), `src/app/globals.css` (`@theme inline`, variante `dark`), `src/app/layout.tsx` (`themeColor`, fontes Fraunces e Inter), `src/account/domain/theme.ts` (cookie `theme`), exceções cruas em `src/ui-kit/AppShell/AppShell.tsx` (marca), `src/ui-kit/Button/Button.tsx` (variante `gold`), `src/ui-kit/PersonBalanceCard/PersonBalanceCard.tsx` (`text-gold-ink`); fora do conjunto varrido: `src/organizers/infrastructure/invitation-mailer.ts`, `supabase/templates/*.html`, `design-system/Orçabeto/` |
| Folhas e diálogos com campos | `src/ui-kit/QuickAdd/QuickAdd.tsx`, `src/ui-kit/IncomeSourceForm/IncomeSourceForm.tsx`, `src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx`, `src/ui-kit/StartingWealthForm/StartingWealthForm.tsx`, `src/ui-kit/MonthIncomeDialog/MonthIncomeDialog.tsx`, `src/ui-kit/CardDialog/CardDialog.tsx`, `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.tsx`, `src/ui-kit/ConfirmDialog/ConfirmDialog.tsx` (com `DeleteAccountDialog`), `src/app/(app)/membros/InviteDialog.tsx`, `src/app/(app)/perfil/categorias/CategoryDialog.tsx`; o `viewport` em `src/app/layout.tsx` |
| Limites de mês | `src/monthly-overview/domain/month-window.ts` (`resolveMonth`, `nextMonth`), `src/ui-kit/MonthNav/MonthNav.tsx`, `src/app/(app)/painel/panel-month.ts`, `src/personal-balance/application/month-computation.ts` (`checkPanelMonth`), `src/personal-balance/domain/starting-wealth.ts` (`checkBalanceMonth`), `src/app/_server/personal-income-use-cases.ts` (`entriesMonthOf`), `src/income-split/application/read-split.ts` (`income.futureMonth`), telas `inicio/HomeScreen.tsx`, `resumo/SummaryScreen.tsx`, `divisao/SplitScreen.tsx`, `painel/PanelClient.tsx`, `perfil/rendimentos/IncomeSourcesScreen.tsx`; datas: `src/ledger/domain/transaction-rules.ts` (`validateOccurredOn`, `DATE_WINDOW_MONTHS`) e `maxDate` em `QuickAdd.tsx` e `lancamentos/[id]/EditScreen.tsx`; limite novo possível: `LedgerPortV2.getTransactionMonthRange` (`src/ledger/application/ledger-port.ts`, `buildMonthRangeQuery` em `transaction-repository.ts`) |
| Entrada da compra parcelada | `src/ui-kit/QuickAdd/QuickAdd.tsx` e `sections.tsx` (`InstallmentsSection`), `src/ui-kit/AmountField/AmountField.tsx`, `src/shared-kernel/amount-input.ts`, `src/ledger/domain/installment-rules.ts`, `src/shared-kernel/money.ts` (`splitCents`), `src/ledger/application/record-transaction.ts` (`recordPurchase`), `src/ledger/application/edit-transaction.ts` (`editPurchase`), `src/app/(app)/lancamentos/[id]/EditScreen.tsx`, `src/app/(app)/inicio/HomeScreen.tsx` (`previewOf`); no banco, `app.write_installments` |

## Arquivos centrais para a intenção 261206-account-income-evolution (histórico)

| Assunto | Arquivos |
| --- | --- |
| Renda e divisão | `src/income-split/**`, `src/app/_server/income-split-*.ts`, `src/app/(app)/split-*.ts`, `src/app/(app)/divisao/**`, `src/ui-kit/IncomeDialog/`, `src/ui-kit/SplitPanel/`, `src/ui-kit/PendingIncomeBanner/`, `supabase/migrations/20261203200843_u6_income_split.sql`, `supabase/migrations/20261203200900_u6_income_split_security.sql` |
| Marca de divisão | `src/ledger/domain/transaction-rules.ts` (`resolveSplitMode`), `src/ledger/application/change-split-mode.ts`, `src/ui-kit/SplitMode/SplitModeSection.tsx`, `src/ui-kit/registrations/u6.ts` |
| Cartões e parcelas | `src/account/domain/card.ts`, `src/account/application/manage-cards.ts`, `src/account/infrastructure/card-repository.ts`, `src/ledger/domain/installment-rules.ts`, `src/ledger/infrastructure/installment-purchase-repository.ts`, `src/app/(app)/perfil/cartoes/**`, `src/ui-kit/CardDialog/`, `supabase/migrations/20261203025700_u4_ledger_security.sql` (nota de 2026-12-09: desde a U5 de 261206 os cartões estão em `src/cards/` e a tela em `src/app/(app)/cartoes/`) |
| Recorrentes | `src/ledger/domain/recurring-rules.ts`, `src/ledger/application/manage-recurring.ts`, `src/ledger/infrastructure/recurring-series-repository.ts`, `src/app/(app)/perfil/recorrentes/**` |
| Organizadores e vínculos | `src/organizers/**`, `supabase/migrations/20261129205800_u3_organizers_security.sql` |
| Início, abas e seletor | `src/app/(app)/inicio/**`, `src/app/_server/overview-use-cases.ts`, `src/app/_server/use-cases.ts`, `src/ui-kit/OrganizerTabs/`, `src/ui-kit/OrganizerSwitcher/`, `src/ui-kit/BalanceCard/` |
| Perfil | `src/app/(app)/perfil/page.tsx`, `src/ui-kit/registrations/*.ts` (`ProfileItemV1`) |
| RLS e funções | `supabase/migrations/*_security.sql` |
