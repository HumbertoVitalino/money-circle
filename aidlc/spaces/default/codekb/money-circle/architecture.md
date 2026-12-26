# Arquitetura

## Architecture Analysis

### System Overview

Aplicação web Next.js 16 (App Router) publicada na Vercel (funções em `gru1`), com banco PostgreSQL 17 e Auth gerenciados pelo Supabase (`sa-east-1`). Todo o código de servidor roda nas funções da Vercel: páginas renderizadas no servidor, Server Actions e alguns route handlers. O navegador nunca fala com o Supabase diretamente; não há variável `NEXT_PUBLIC_*`. O servidor se conecta ao banco pelo pooler em modo transação como o papel de login `app_server`, que não tem privilégio próprio em tabela nenhuma e só pode assumir `authenticated` dentro de uma transação.

### Architectural Style

**Monólito modular em camadas, orientado a domínio**, com evidências:

- Módulos de domínio em `src/<modulo>/` com `domain/` (funções puras), `application/` (casos de uso), `infrastructure/` (repositórios Drizzle sobre a transação da pessoa) e `contracts/` (portas `*-port.v1.ts` versionadas). Um módulo só lê e escreve as próprias tabelas; os outros falam com ele pela porta.
- Comunicação assíncrona lógica por **eventos de domínio em processo** (`src/platform/events/bus.ts`), entregues na **mesma transação** de quem publica, em ordem fixa por canal, com o contrato copiado em AsyncAPI (`catalog.asyncapi.yaml`).
- **Segurança no banco** como fronteira principal: RLS ligada e forçada em toda tabela, privilégios por coluna, e "caminhos restritos" (funções `app.*` SECURITY DEFINER com `search_path` vazio que conferem o chamador por conta própria).
- **Dois caminhos ao banco**, impostos por regra de ESLint: `withPersonTransaction` (com a pessoa) e `withServerCall` (sem pessoa, só funções `private.*` de uma lista fechada).
- **Pontos de extensão de UI** (contrato 8): cada unidade registra abas do organizador, itens do Perfil, seções do formulário e marcas da linha em `src/ui-kit/registrations/uN.ts`.

### Component Relationships

```mermaid
flowchart TD
  Browser["Navegador"] --> Proxy["src/proxy.ts"]
  Proxy --> Pages["Paginas e Server Actions src/app"]
  Pages --> Handlers["Handlers *-handlers.ts"]
  Handlers --> Server["Composicao src/app/_server"]
  Server --> PT["withPersonTransaction"]
  Proxy --> Auth["Supabase Auth"]
  Pages --> Auth
  Server --> Account["Account"]
  Server --> Organizers["Organizers"]
  Server --> Categories["Categories"]
  Server --> Ledger["Ledger"]
  Server --> IncomeSplit["IncomeSplit"]
  Server --> Overview["MonthlyOverview"]
  Server --> PB["PersonalBalance"]
  Server --> PI["PersonalIncome"]
  Server --> Cards["Cards"]
  PB -->|LedgerPortV2 e IncomeSplit| Ledger
  PB --> PI
  IncomeSplit -->|OrganizersPortV1| Organizers
  IncomeSplit -->|LedgerPortV1.ensureMonth| Ledger
  Ledger -->|OrganizersPortV1| Organizers
  Ledger -->|CategoriesPortV1| Categories
  Ledger -->|fechamento do cartao| Cards
  Overview -->|LedgerPortV1| Ledger
  Overview -->|CategoriesPortV1| Categories
  Categories -->|OrganizersPortV1| Organizers
  Account --> Bus["Barramento de eventos"]
  Organizers --> Bus
  Bus --> Organizers
  Bus --> Categories
  Bus --> Ledger
  Bus --> IncomeSplit
  Bus --> Account
  Bus --> Cards
  PT --> DB["PostgreSQL app e private"]
  Limiter["Limitador e metricas"] --> SC["withServerCall"]
  SC --> DB
  Pages --> UiKit["UiKit e registro de extensoes"]
```

<!-- Text fallback: navegador -> proxy -> páginas e Server Actions -> handlers -> composição _server -> transação da pessoa -> módulos de domínio (Account, Organizers, Categories, Ledger, IncomeSplit, MonthlyOverview, PersonalBalance, PersonalIncome, Cards) -> PostgreSQL; módulos falam por portas e eventos; limitador e métricas pelo caminho sem pessoa; páginas desenham com o UiKit. -->

Texto alternativo: o navegador passa pelo `proxy` (correlação, origem, sessão, aceite) e chega às páginas e Server Actions de `src/app`. As ações chamam handlers, que validam a entrada com zod e chamam a composição de `src/app/_server`. A composição abre a transação da pessoa e monta repositórios e portas de Account, Organizers, Categories, Ledger, IncomeSplit e MonthlyOverview sobre ela. IncomeSplit usa Organizers e o `ensureMonth` do Ledger; Ledger usa Organizers, Categories e o dia de fechamento do cartão; MonthlyOverview lê só Ledger e Categories, nunca IncomeSplit. Account e Organizers publicam eventos; o barramento entrega a Organizers, Categories, Ledger, IncomeSplit e Account. O limitador e as métricas usam o caminho sem pessoa. As páginas desenham com o UiKit e o registro de extensões. Desde a intenção 261206 (U1 a U4), a composição também monta PersonalIncome (fontes de renda da pessoa) e PersonalBalance (patrimônio inicial e saldo do mês da pessoa), que lê os gastos e as cotas pelo `LedgerPortV2` e pela porta do IncomeSplit e as rendas pela porta do PersonalIncome; os contratos V2 (`LedgerPortV2`, `MonthlyOverviewPortV2`) substituíram os V1 nas leituras de organizador. Desde a U5 de 261206 (verificado por leitura superficial em 2026-12-09), os cartões saíram do Account para o módulo Cards (`CardsPortV1`, ADR-013): o Ledger pede a ele o dia de fechamento, e o Cards reage a `MembershipEnded` e `AccountDeleted`. Desde as U6 e U7 de 261206 (só percorridas em 2026-12-11; fora do diagrama), há também os módulos Savings (`SavingsPortV1`, caixinhas) e Benefits (`BenefitsPortV1`, VR/VA), cada um com a mesma organização e reação a `AccountDeleted`.

### Data Flow

1. **Requisição**: o `proxy` gera o id de correlação, recusa escrita de outra origem (403), valida e renova a sessão, aplica a inatividade de 30 dias pelo cookie assinado `session_meta` e manda para "Antes de começar" quem não aceitou as versões atuais dos textos legais.
2. **Ação**: a Server Action monta `requestMeta`, cookies e identidade (`getIdentity` valida o token do Supabase e exige `session_id`); o handler confere a origem, valida com zod e chama o caso de uso dentro de `observe` (log sem dados pessoais e métrica depois da resposta).
3. **Transação da pessoa**: `withPersonTransaction` abre `BEGIN`, aplica `role = authenticated` e os `request.jwt.claims` (sub, session_id) só na transação e confere a sessão viva em `auth.sessions` no mesmo comando (`private.assert_live_session`). Toda leitura e escrita passa pela RLS com `auth.uid()`.
4. **Regras**: o domínio decide em funções puras; o que precisa ser atômico ou ler dados de outros membros vai para funções SQL restritas (`app.ensure_series_month`, `app.write_installments`, `app.month_split`, `app.freeze_split_on_exit`, `app.end_membership`, `app.delete_my_account` e outras).
5. **Eventos**: o publicador chama `eventBus.publish(tx, evento)`; os assinantes rodam em sequência na mesma transação; qualquer falha desfaz tudo.
6. **Resposta**: `Result` (`ok` ou `NOT_FOUND`/`FORBIDDEN`/`VALIDATION`/`CONFLICT`) vira `ActionResult` com mensagem em pt-BR; a sessão revogada vira `SESSION_ENDED` e limpa os cookies.

### Key Design Decisions

- **Centavos inteiros** em `integer` (lançamento, renda) e `bigint` (somas do mês congelado); proporções em centésimos de ponto percentual (6000 = 60,0%); resto distribuído centavo a centavo da maior renda para a menor, empate pelo `reported_at` mais antigo.
- **Isolamento por RLS em três chaves**: por organizador (`app.is_active_member(organizer_id)`), por pessoa (`person_id = auth.uid()`: `user_profile`, `card`, `policy_acceptance`) e por vínculo próprio ativo (`monthly_income`, `income_sharing_settings`).
- **Renda nunca exposta** (ADR-005): a RLS só deixa a pessoa ler a própria renda; `app.month_split` é o único leitor das rendas do organizador e só devolve o valor de quem escolheu `amount`.
- **Ocorrências e parcelas escritas pelo banco**, copiando o autor da série ou da compra, nunca um autor enviado pelo cliente; chaves únicas por (série, mês) e (compra, número) garantem idempotência.
- **Idempotência do registro** por `(author_membership_id, idempotency_key)` com `INSERT … ON CONFLICT DO NOTHING` e comparação do que a chave já escreveu.
- **Meses como texto `YYYY-MM`** no fuso de São Paulo.
- **Vínculo encerrado sem dados pessoais**: `end_membership` zera `person_id`, `display_name` e `last_used_at`; a renda do vínculo é apagada depois do congelamento.
- **Exclusão de conta tudo ou nada** numa única transação, com `AccountDeleted` encadeando `OrganizerDeleted` e `MembershipEnded` e marcando `app.account_deleting` para liberar os caminhos de limpeza.
- **Publicação só pelo GitHub Actions** (`deliver.yml`): migração antes do deploy, deploy por CLI com `--environment` explícito, conferência depois.
- **Tema por tokens semânticos**: `src/ui-kit/tokens.css` define as variáveis (`--primary`, `--accent`, `--chart-1..5` e outras) para o claro (`:root`), para o escuro do aparelho (`@media (prefers-color-scheme: dark) :root:not(.light)`) e para o escuro escolhido (`:root.dark`); `src/app/globals.css` as expõe ao Tailwind (`@theme inline`) e define a variante `dark`. O tema escolhido ("Claro", "Escuro", "Automático") vive só no cookie `theme`, lido no servidor por `src/app/layout.tsx`, que põe `.light` ou `.dark` em `<html>` antes da primeira pintura (BR21.15). Os componentes usam as classes semânticas; poucas exceções usam as cores de marca diretamente (ver `technology-stack.md`). Consequência verificada em 2026-12-11: como o layout raiz lê `cookies()`, **toda página é renderizada a cada pedido**, inclusive as públicas; nenhuma é gerada estaticamente. Relido em 2026-12-14 (intenção 261214-brand-identity): o desenho vale igual; o cookie é HTTP-only, então só o servidor o grava (`setThemeAction`), e a troca acontece em dois tempos: o `ThemeSelector` muda a classe de `<html>` na hora e a ação guarda o cookie e revalida o layout inteiro (Interação 16). "Automático" não põe classe nenhuma e deixa o CSS seguir `prefers-color-scheme`.
- **Camada visual em três níveis** (verificado em 2026-12-14): (1) cores, fontes, raios e sombras em variáveis CSS (`tokens.css` e o `@theme inline` de `globals.css`); (2) componentes do UiKit que só usam as classes semânticas e o `Button` com variantes `cva`; (3) telas de `src/app/` que compõem os componentes com classes do Tailwind escritas no JSX, inclusive tamanhos de texto em pixels. Não há escala tipográfica nem espaçamento nomeados em uso (os tokens `--space-*` e `--radius-*-ds` existem e nada os lê), nem folha inferior comum (13 cópias da mesma linha de classes). A cadeia está na Interação 17; as exceções e a lista dos arquivos, em `technology-stack.md` e `code-structure.md`. Nota de 2026-12-16 (intenção 261215-keyboard-and-date): a U3 de 261214 criou a escala de texto `type-*`, os raios nomeados (`rounded-field`, `rounded-sheet`) e a folha comum `Sheet`, que as 13 folhas com campos usam; ver a decisão seguinte e `technology-stack.md` (nota de 2026-12-16).
- **Diálogos e folhas pelo Radix** (`Dialog`, `AlertDialog`): no celular, folha inferior fixa (`fixed inset-x-0 bottom-0`), a partir de `md` centralizada; confirmações sempre centralizadas. Diálogo empilhado sobe o `z-index` (40/50, 60/70, 80/90). Nota de 2026-12-16: desde a U3 de 261214 (commit `e7896e1`) a folha é um componente só, `src/ui-kit/Sheet/Sheet.tsx`: `Dialog` do Radix com sobreposição `bg-overlay`, conteúdo `motion-sheet sheet-fit fixed inset-x-0 bottom-0` com largura até 480 px (centralizado a partir de `md`), puxador, cabeçalho com título e "Fechar", corpo rolável e rodapé opcional fora do corpo com a área segura de baixo. As camadas saem de `--layer-sheet` (50) com deslocamentos por `stackLevel` (0: sobreposição −10 e conteúdo 0; 1: +10 e +20; 2: +30 e +40). Ao abrir, o `Sheet` não deixa o Radix escolher o foco: põe o foco no primeiro `input`, `select` ou `textarea` do corpo (ou em "Fechar", sem campo) e, ao fechar, devolve o foco a quem abriu (ou a `returnFocus`). O efeito no teclado do celular está na Interação 18.
- **Meses navegáveis até o atual**: toda tela com `?mes=YYYY-MM` trata mês futuro como inválido ou como o mês atual (BR19.6, BR5.6, BR1.3); a data digitada de um lançamento vai até 12 meses à frente (BR14.2) e as parcelas podem cair até 24 meses à frente. Ver Interação 8. Nota de 2026-12-09 (intenção 261209-usability-quick-wins): a Início e o Resumo já vão até `lastMonth` (`futureLimit` em `src/app/_server/use-cases.ts`); o Painel e "Gastos do mês" continuam parados no mês atual (`panelMonthOf`), e a fatura vai até 24 meses à frente (`LATER_MONTHS`).
- **Mês em que o gasto conta** (U5 de 261206, verificado em 2026-12-09): o gatilho do cartão grava `transaction.invoice_month` (`app.invoice_month`: até o dia de fechamento efetivo, o mês da data; depois, o seguinte) e `transaction.counting_month`; a lista do organizador, os totais, o saldo da pessoa e o Painel leem por `counting_month`. Uma compra no cartão depois do fechamento conta no mês seguinte, e cada parcela fica num dia do mês da sua fatura.
- **"Fatura atual" é a do mês do calendário** (2026-12-09): `app.my_cards()` devolve, para cada cartão, a fatura de `to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM')`; a fatura sem `?mes=` abre no mesmo mês. Não existe a ideia de "fatura aberta" (a que recebe uma compra feita hoje) nem de valor comprometido nas faturas seguintes.
- **Navegação por tela, sem casca comum** (2026-12-09): `src/app/(app)/layout.tsx` só põe o `AppShell` (coluna de até 480 px, `pb-28`); cada tela desenha o seu cabeçalho e a sua volta. Ver Interação 11. Nota de 2026-12-11: a intenção 261209-usability-quick-wins acrescentou o `BottomNav` (Painel, Lançamentos, Cartões, Perfil), montado pelo layout do grupo `(app)` depois do `AppShell` (relido) e escondido no detalhe de um lançamento (`showsBottomNav`); o `AppShell`, o (+), o toast e o rodapé de "Gastos do mês" reservam a altura dele por `--bottom-nav-offset`, que `globals.css` liga só quando a página tem `[data-testid="bottom-nav"]`. O Painel ganhou o seu (+) (`PanelQuickAdd`).
- **Superfície pública e CSP** (verificado em 2026-12-11): o `proxy` só exige sessão (e aceite) nos prefixos de `PROTECTED_PREFIXES` (`/painel`, `/pendencias`, `/boas-vindas`, `/inicio`, `/perfil`, `/membros`, `/lancamentos`, `/resumo`, `/divisao`, `/vr-va`) e só sessão em `/antes-de-comecar` e `/nova-senha`; o resto é público para o `proxy`, mas a única página pública que apresenta o produto é a tela de entrar. `/cartoes` e `/investimentos` não estão na lista: a página confere a sessão sozinha (`getIdentity`, `redirect("/entrar")`), mas o aceite das versões atuais não é exigido ali. Mesmo num caminho público, o `proxy` valida a identidade pelo cookie (`getClaims`) em todo pedido que não seja `/api/`, e o `matcher` só deixa de fora `_next/static`, `_next/image`, `favicon.ico` e arquivos de imagem e fonte. Os cabeçalhos de segurança (`src/platform/http/security-headers.ts`, aplicados a todo caminho por `next.config.ts`) fixam `default-src 'self'`, `script-src 'self' 'unsafe-inline'` (mais `'unsafe-eval'` só em desenvolvimento), `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `font-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` mais a origem do Supabase do ambiente e `https://accounts.google.com`, e `frame-ancestors 'none'`; também HSTS de 2 anos, `nosniff`, `Referrer-Policy strict-origin-when-cross-origin`, `X-Frame-Options DENY` e `Permissions-Policy` sem câmera, microfone e localização. Sem `frame-src` próprio, vale `default-src 'self'`: nenhum vídeo ou mapa incorporado de terceiro carrega. O teste `security-headers.test.ts` confere o `form-action` do Google, que as outras diretivas ficam na própria origem, o `'unsafe-eval'` só em desenvolvimento e os cabeçalhos fixos. Qualquer serviço externo numa página pública (análise de visitas, pixel, chat, checkout, formulário de captação) exige mudar a diretiva certa, com teste, como pede o conhecimento do time (`operacao-e-entrega.md`). Nota de 2026-12-13 (intenção 261213-pre-release-admin, `src/proxy.ts` relido): a lista de `PROTECTED_PREFIXES` (L47 a L59) é a mesma, e a falta de `/cartoes` e `/investimentos` está confirmada; o efeito completo está na Interação 14. A raiz `/` agora mostra a página de apresentação para o visitante (commit `4de02c7`; `src/app/page.tsx` e `src/app/_landing/root-destination.ts` não foram relidos), então a frase "a única página pública que apresenta o produto é a tela de entrar" e a Interação 13 descrevem o estado de 2026-12-11. Nota de 2026-12-14 (intenção 261214-brand-identity): `/cartoes`, `/investimentos` e `/admin` estão agora em `PROTECTED_PREFIXES`; `/` foi relida e mostra a apresentação ao visitante. Para a camada visual, a CSP significa que fontes, imagens, ilustrações e animações novas precisam vir da própria aplicação (`next/font`, arquivos importados pelo código, SVG embutido ou `data:`); estilos inline e atributos `style` são aceitos.
- **Acesso ao banco e operador** (verificado em 2026-12-13): o servidor só tem o papel de login `app_server` (`LOGIN NOINHERIT NOBYPASSRLS`, `statement_timeout` de 5 s, `grant authenticated ... with inherit false, set true`), sem privilégio em tabela; `DATABASE_URL` aponta para o pooler em modo transação (`src/platform/db/client.ts`). Há só dois caminhos, impostos pelo ESLint (`no-restricted-imports` de `platform/db/client` fora de `person-transaction.ts` e `server-call.ts`): (1) `withPersonTransaction`, que assume `authenticated` com os claims da pessoa e confere a sessão viva no mesmo comando, de modo que a RLS só deixa passar os dados dela; (2) `withServerCall`, uma chamada a uma função de uma lista fechada (`ServerFunctions` em `server-call.ts`: limitador, saúde, métrica, prévia e cota de convite, marcador de link de recuperação). Nenhum dos dois lê dados de várias pessoas. **Não existe papel, tela, variável de ambiente nem tabela de administrador** (busca de 2026-12-13 em `src/`, `supabase/migrations/`, `scripts/`, `.env.example` e `.github/workflows/`); o único acesso de operador é o dono do banco (`postgres.<ref>`, pooler em modo sessão), usado fora da aplicação por `scripts/backup.sh`, `scripts/ops-redelete.ts` (na máquina da pessoa) e `indicators.yml` (no CI). As rotas `/api/saude/config` e `/api/saude/email` são as únicas que exigem um segredo de operação (`HEALTH_CHECK_TOKEN`). Um painel administrativo dentro da aplicação precisa, portanto, de uma decisão nova: quem é administrador e por qual caminho ao banco ele lê agregados (por exemplo uma função `private.*` nova na lista fechada, que devolva só números). Nota de 2026-12-14: a intenção 261213 criou o painel `/admin` (`src/app/(app)/admin/`), que responde "página não encontrada" a quem não é administrador; o caminho ao banco dele não foi relido nesta execução.
- **Teclado virtual em três peças** (verificado em 2026-12-16, intenção 261215-keyboard-and-date): (1) o `viewport` pede `interactiveWidget: "resizes-content"` (`src/app/layout.tsx` L46 a L60), para que o teclado encolha a viewport de layout; (2) o `ViewportFit` (montado uma vez no layout raiz) escreve `--app-vh` com a altura da `visualViewport` e, quando um campo dentro de um diálogo ganha foco, chama `scrollIntoView({ block: "center" })` depois que a altura muda ou depois de 350 ms; (3) a utilidade `sheet-fit` limita a folha a `--app-vh` e a deixa rolar por dentro. Nada posiciona a folha pela área visível: ela continua presa à base da viewport de layout (`bottom-0`), sem ler `visualViewport.offsetTop`, `env(keyboard-inset-*)` ou a API `VirtualKeyboard`. Ver Interação 18. Nota de 2026-12-20: corrigido pela intenção 261215 (commit `d290546`): o `ViewportFit` publica também `--keyboard-inset` (a parte da página coberta pelo teclado), `sheet-fit` prende a base da folha nele, e o campo em foco é trazido à vista rolando só a caixa da folha, sem `scrollIntoView`.
- **Destino depois de entrar decidido em vários lugares** (verificado em 2026-12-20): não há uma regra única de "para onde ir". `signIn` escolhe `/convite`, `/painel` ou `/antes-de-comecar`; o Google vai sempre a `/painel`; a confirmação do email, a `/painel` ou de volta ao convite; "Antes de começar" e o aceite do convite, a `/painel`; e o Painel desvia para `/boas-vindas`. Quem acrescentar uma etapa ao primeiro uso precisa passar por todos. Ver Interações 20 e 21.
- **Estado de primeiro uso derivado, não guardado** (2026-12-20): as boas-vindas usam uma regra pura (`shouldShowWelcome`) sobre fatos lidos na hora, e só "Fazer depois" é gravado, por uma função restrita. É o padrão a seguir para novos passos: derivar o que os dados já dizem e guardar só a escolha da pessoa.

### Improvement Opportunities

- Concentrar regras duplicadas em TS e SQL (divisão proporcional, parcelas) ou gerar os testes de equivalência a partir de uma tabela de casos única.
- Reduzir o custo dos dublês em memória (`src/testing/in-memory.ts`) com mais testes de integração contra o Supabase local nas áreas de SQL pesado.
- Separar a composição `servicesFor` por área, para não montar todos os repositórios em cada transação.
- Tratar o `split_mode` como domínio de valores único (tipo, check, zod, UI) antes de acrescentar novos modos.
- Introduzir uma leitura agregada por pessoa (vários organizadores) como porta própria, em vez de a Início depender sempre do "último organizador usado" (feito em parte pela U4 de 261206: o Painel e o `PersonalBalancePortV1`).
- Concentrar a regra "até que mês se navega" numa política única (hoje são sete funções e o `MonthNav`, ver Interação 8), recebendo o limite superior como dado em vez de fixar o mês atual.
- Extrair uma folha inferior comum (`Sheet`) para os nove diálogos com campos, com o tratamento do teclado virtual num lugar só (ver Interação 7). Nota de 2026-12-16: feito pela U3 de 261214 (`src/ui-kit/Sheet/`); o tratamento do teclado ainda está dividido entre o `Sheet`, o `ViewportFit`, `sheet-fit` e o `viewport` do layout (ver Interação 18).
- Uma casca de navegação no layout do grupo `(app)`, com as camadas fixas da base (navegação, botão (+), toast, rodapés `sticky`) ordenadas num lugar só, em vez de deslocamentos fixos espalhados (2026-12-09; ver Interação 11).
- Levar o mês da fatura até a tela que registra (`TransactionItem` hoje perde `card.invoiceMonth`) e distinguir "fatura do mês" de "fatura aberta" na leitura dos cartões (2026-12-09; ver Interação 9).
- Separar as páginas públicas das autenticadas num grupo de rotas próprio, com casca, metadados e ativos (favicon, imagem de compartilhamento, `robots`, `sitemap`) próprios, e decidir se o tema do cookie precisa valer ali, o que permitiria servir a apresentação sem renderizar a cada pedido (2026-12-11; ver Interação 13).
- Inverter a regra do `proxy` para o grupo `(app)`: exigir sessão e aceite por padrão em todo caminho autenticado (ou derivar a lista das rotas do grupo), em vez de uma lista que cada unidade precisa lembrar de atualizar; hoje a U5 e a U6 de 261206 ficaram de fora (2026-12-13; ver Interação 14).
- Guardar números agregados por dia numa tabela `private.*` escrita por tarefa agendada (no padrão de `private.job_run_log` e `pg_cron`), em vez de recontar as tabelas vivas, que apagam o passado (2026-12-13; ver Interação 15 e `dependencies.md`, Dados do funil).
- Dar à camada visual uma escala nomeada (tamanhos de texto, entrelinhas, espaços e raios como tokens do `@theme`), no lugar dos pixels soltos em cada componente, para que um redesenho mude a escala num lugar só (2026-12-14; ver Interação 17).
- Um único arquivo de símbolo da marca, usado pelo `BrandLockup`, pelo favicon e pela imagem de compartilhamento, com as cores vindas de um só lugar (2026-12-14; hoje são quatro cópias).
- A cor da barra do navegador (`themeColor`) seguir o tema escolhido no cookie, e não só a preferência do aparelho (2026-12-14; ver Interação 16). Nota de 2026-12-16: feito (`generateViewport` em `src/app/layout.tsx`).
- Páginas próprias de "não encontrado" e de erro fatal (`not-found.tsx`, `global-error.tsx`) com a marca e o tema (2026-12-14).
- Transições de entrada e saída nas folhas, diálogos e toast pelo `tw-animate-css` já importado, contando com o bloco global de movimento reduzido (2026-12-14). Nota de 2026-12-16: feito pela U3 de 261214 com classes próprias em CSS (`motion-sheet`, `motion-overlay`, `motion-notice`), sem o `tw-animate-css`.
- Posicionar a folha pela área visível, e não só limitar a altura dela, para que o teclado que cobre a página (sem redimensionar) não esconda a base da folha; e decidir, no celular, se a folha deve abrir já com o teclado (foco no primeiro campo) ou esperar o toque (2026-12-16; ver Interação 18). Nota de 2026-12-20: feito pela 261215 (`--keyboard-inset`; "Novo gasto" abre sem teclado).
- Um campo de data comum no UiKit (rótulo, limites, estilo de `FIELD_CONTROL` e um `maxDate` só), no lugar dos seis `<input type="date">` escritos à mão, e a data do registro rápido à vista em vez de escondida na linha "Hoje · [organizador]" (2026-12-16; ver Interação 19). Nota de 2026-12-20: feito pela 261215 (`src/ui-kit/DateField/`); o `maxDate` de 12 meses continua escrito no `QuickAdd` e no `EditScreen`.
- Uma regra única de destino depois de entrar (pura, com convite, aceite e boas-vindas como entrada), usada por email, Google, confirmação e "Antes de começar" (2026-12-20; ver Interação 21).
- Expor na `OrganizersPortV1` o que um guia de primeiros passos precisa (convites pendentes por organizador), em vez de a tela ler o repositório de convites (2026-12-20; ver Interação 20).

## Interaction Diagrams

### 1. Registrar um lançamento (registro rápido)

```mermaid
sequenceDiagram
  participant UI as HomeScreen e QuickAdd
  participant SA as recordTransactionAction
  participant H as handleRecordTransaction
  participant UC as recordTransactionFor
  participant PT as withPersonTransaction
  participant L as recordTransaction Ledger
  participant O as OrganizersPort
  participant C as CategoriesPort
  participant DB as PostgreSQL com RLS
  UI->>SA: valor, categoria, chave de idempotencia, opcoes
  SA->>H: entrada e identidade
  H->>H: confere origem e valida com zod
  H->>UC: observe ledger.record
  UC->>PT: abre transacao da pessoa
  PT->>DB: set_config role e claims, assert_live_session
  UC->>L: recordTransaction
  L->>O: requireActiveMembership
  O->>DB: le membership ativa
  L->>C: validateForTransaction
  L->>L: valida gasto, valor, data ate 12 meses, descricao, ownership
  alt parcelado
    Note over UI,L: amountCents e o TOTAL da compra
    L->>DB: insere installment_purchase com total_amount_cents e chama app.write_installments
  else recorrente
    L->>DB: insere recurring_series e a primeira ocorrencia
  else simples
    L->>DB: INSERT transaction ON CONFLICT DO NOTHING
  end
  L->>O: setLastUsedOrganizer
  PT->>DB: COMMIT
  UC-->>UI: item da lista e toast com Desfazer
```

<!-- Text fallback: QuickAdd -> recordTransactionAction -> handler (origem, zod) -> caso de uso -> transação da pessoa -> Ledger exige vínculo e categoria -> grava parcelada, recorrente ou simples -> COMMIT -> item e toast. -->

Texto alternativo: a tela envia a entrada à Server Action; o handler confere a origem e valida; o caso de uso abre a transação da pessoa (papel, claims e sessão viva num comando). O Ledger exige vínculo ativo, valida a categoria pela porta de Categories e as regras do lançamento, e escreve: compra parcelada (o banco escreve as parcelas), série recorrente (com a primeira ocorrência) ou lançamento simples idempotente. Marca o organizador como último usado e confirma a transação; a tela mostra o item e o toast com "Desfazer".

Detalhes verificados em 2026-12-09 (intenção 261209-homologation-quick-wins): o registro rápido só aceita gasto (U1 de 261206) e envia `ownership` apenas quando não é "Dividida" (U3). Na compra parcelada, o único valor digitado é o **total** (`AmountField` do `QuickAdd`, enviado como `amountCents`); `validateInstallments` exige 2 a 24 parcelas, total até `MAX_TRANSACTION_CENTS` e total ≥ número de parcelas; `firstInstallmentMonth` decide o mês da primeira parcela pelo dia de fechamento; o banco divide o total com a mesma regra de `splitCents` (parcelas iguais e a diferença na última). A prévia "N parcelas de R$ X, de mmm/aaaa a mmm/aaaa" (`installmentPreview`) é calculada no navegador a partir do total. A edição de uma parcela (`EditScreen.tsx`) abre a compra inteira e também edita o total. Nota de 2026-12-09 (intenção 261209-usability-quick-wins): "Valor total | Valor da parcela" já existe (`AmountModeChoice`, `totalFromInstallment`), sempre enviando o total; o que acontece depois de gravar, quando a compra é no cartão, está na Interação 9.

### 2. Abrir a Divisão de um mês

```mermaid
sequenceDiagram
  participant P as divisao/page.tsx
  participant UC as loadSplitPage
  participant PT as withPersonTransaction
  participant S as loadSplitMonth IncomeSplit
  participant O as OrganizersPort
  participant LG as LedgerPort
  participant DB as PostgreSQL
  P->>UC: identidade e mes
  UC->>PT: transacao da pessoa
  UC->>O: getLastUsedOrganizer e listMyOrganizers
  UC->>S: loadSplitMonth
  S->>O: requireActiveMembership e listActiveMembers
  Note over S: so organizador compartilhado com 2 ou mais membros
  S->>LG: ensureMonth
  LG->>DB: app.ensure_series_month
  S->>DB: le a propria renda do mes e do anterior via RLS
  S->>DB: le a propria preferencia via RLS
  S->>DB: app.month_split
  DB-->>S: status, total dividido, membros com proporcao e cota
  S->>O: getMembershipLabels para ex-membros
  S-->>P: SplitView sem renda escondida
```

<!-- Text fallback: divisao/page -> loadSplitPage -> transação da pessoa -> IncomeSplit exige vínculo e 2+ membros -> ensureMonth -> lê a própria renda e preferência -> app.month_split -> SplitView sem renda escondida. -->

Texto alternativo: a página carrega o organizador atual e a lista; o IncomeSplit exige vínculo ativo num organizador compartilhado com dois ou mais membros, garante o mês (o banco escreve ocorrências pendentes), lê a renda própria do mês e do mês anterior (para sugerir) e a preferência própria, e chama `app.month_split`, que devolve o estado, o total dos gastos divididos e, por membro, se informou, a proporção, a cota e a renda só de quem escolheu mostrar. Os nomes de ex-membros vêm de `getMembershipLabels`.

### 3. Informar a renda do mês

Histórico: este fluxo (renda por vínculo pelo `IncomeDialog`) foi substituído pela renda da pessoa em Perfil > Rendimentos (U1 e U2 de 261206; `IncomeDialog` e `saveIncomeAction` não existem mais). O fluxo novo não foi varrido a fundo nesta execução.

```mermaid
sequenceDiagram
  participant D as IncomeDialog
  participant SA as saveIncomeAction
  participant M as saveIncome IncomeSplit
  participant DB as PostgreSQL
  D->>SA: organizador, mes, centavos, visibilidade, consentimento
  SA->>M: dentro da transacao da pessoa
  M->>M: requireSplit, valida valor e mes nao futuro
  M->>DB: split_snapshot do mes existe
  alt mes congelado
    M-->>D: VALIDATION income.frozen
  else aberto
    M->>DB: le income_sharing_settings do proprio vinculo
    alt primeira renda sem consentimento marcado
      M-->>D: VALIDATION income.consentRequired
    else
      M->>DB: cria ou atualiza income_sharing_settings
      M->>DB: upsert monthly_income por membership e mes
      Note over DB: gatilho recusa mes congelado
    end
  end
  SA-->>D: ok e revalida /divisao e /inicio
```

<!-- Text fallback (histórico): IncomeDialog -> saveIncomeAction -> saveIncome valida -> mês congelado recusa -> sem consentimento recusa -> grava preferência e renda do mês. -->

Texto alternativo: o diálogo envia a renda; o caso de uso exige a divisão disponível, valida valor e mês (nunca futuro), recusa mês congelado, exige o consentimento na primeira renda (criando a preferência) ou ajusta a visibilidade, e faz o upsert em `monthly_income` por vínculo e mês. Um gatilho no banco também recusa escrever em mês congelado. Em sucesso, a Divisão e a Início são revalidadas.

### 4. Sair de um organizador compartilhado (congelamento)

```mermaid
sequenceDiagram
  participant UI as MembersScreen
  participant A as leaveOrganizerAction
  participant OR as leaveOrganizer Organizers
  participant DB as PostgreSQL
  participant B as Barramento
  participant IS as onMembershipEnded IncomeSplit
  UI->>A: organizador
  A->>OR: transacao da pessoa
  OR->>DB: app.end_membership com reason left
  Note over DB: status ended, person_id e nome zerados
  OR->>B: publica MembershipEnded
  B->>IS: assinante IncomeSplit U6
  IS->>DB: app.freeze_split_on_exit
  DB->>DB: trava rendas, congela meses fechados em split_snapshot e shares
  DB->>DB: apaga monthly_income e income_sharing_settings do vinculo
  OR->>OR: volta ao Pessoal como ultimo usado
  A-->>UI: redireciona
```

<!-- Text fallback: MembersScreen -> leaveOrganizerAction -> app.end_membership -> MembershipEnded -> IncomeSplit app.freeze_split_on_exit (congela e apaga a renda do vínculo) -> volta ao Pessoal. -->

Texto alternativo: a saída chama `app.end_membership`, que encerra o vínculo e zera a pessoa e o nome; em seguida `MembershipEnded` é publicado e o IncomeSplit chama `app.freeze_split_on_exit`, que aceita só vínculo encerrado nesta mesma transação, trava as rendas do organizador, congela os meses em que todos informaram renda (snapshot e cotas, sem valor de renda) e só então apaga a renda e a preferência do vínculo. A pessoa volta para o Pessoal.

### 5. Excluir a conta

```mermaid
sequenceDiagram
  participant UI as Perfil DeleteAccountItem
  participant DA as deleteAccount Account
  participant DB as PostgreSQL
  participant B as Barramento
  participant OG as Organizers U3
  participant LC as Cartoes Ledger U4
  participant CT as Categories U2
  participant LE as Ledger U4
  participant IS as IncomeSplit U6
  UI->>DA: confirmacao EXCLUIR
  DA->>DB: app.lock_my_account
  DA->>B: AccountDeleted
  B->>OG: onAccountDeleted marca app.account_deleting
  loop cada vinculo ativo
    alt unico participante
      OG->>B: OrganizerDeleted
      B->>CT: apaga categorias
      B->>LE: apaga lancamentos, series e compras
      B->>IS: apaga rendas, preferencias e congelados
      OG->>DB: app.delete_sole_organizer_on_account_deletion
    else ha outros membros
      OG->>DB: transfer_ownership_on_exit se dono
      OG->>DB: app.end_membership account-deleted
      OG->>B: MembershipEnded
      B->>IS: app.freeze_split_on_exit
    end
  end
  OG->>DB: app.delete_my_pending_invitations
  B->>LC: app.delete_my_cards_on_account_deletion
  DA->>DB: app.delete_my_account
  Note over DB: aceites, perfil, registro de exclusao e auth.users
```

<!-- Text fallback: confirmação EXCLUIR -> app.lock_my_account -> AccountDeleted -> por vínculo: apaga o organizador solo (OrganizerDeleted) ou passa a posse e encerra (MembershipEnded) -> apaga convites e cartões -> app.delete_my_account. -->

Texto alternativo: depois da confirmação, a conta é travada; `AccountDeleted` faz o Organizers marcar a exclusão e, para cada vínculo ativo, ou apagar o organizador em que a pessoa é a única participante (publicando `OrganizerDeleted`, que limpa categorias, lançamentos e dados de renda nessa ordem), ou passar a posse e encerrar o vínculo (publicando `MembershipEnded`, que congela a divisão). Depois os convites pendentes e os cartões são apagados, e `app.delete_my_account` remove aceites, perfil e a pessoa do Auth, deixando só o identificador no registro de exclusões por 35 dias. Nota de 2026-12-09: desde a U5 de 261206 os cartões são do módulo Cards, que assina `AccountDeleted` (`app.cards_on_account_deleted`); este diagrama não foi revarrido.

### 6. Início de um organizador com o topo do mês

```mermaid
flowchart LR
  A["inicio/page.tsx"] --> B["loadHomeFor com resolveMonth"]
  B --> C["getLastUsedOrganizer"]
  C --> D["ensureMonth e lista paginada de gastos"]
  C --> E["readMonthSummary"]
  B --> G["listMyOrganizers e cartoes"]
  A --> T["loadOrganizerTopFor"]
  T --> K["computeMonthFor Minha parte so em compartilhado"]
  T --> M["MonthlyOverviewPortV2 Saidas do mes"]
  A --> H["HomeScreen com MonthNav, BalanceCard, lista e QuickAdd"]
```

<!-- Text fallback: inicio/page -> loadHomeFor (mês, último organizador, ensureMonth, lista, resumo, organizadores e cartões) e loadOrganizerTopFor (Saídas do mês, Minha parte) -> HomeScreen com MonthNav, BalanceCard, lista e QuickAdd. -->

Texto alternativo: a Início (atualizada pela U4 de 261206; quem entra cai primeiro no Painel) resolve o mês do endereço com `resolveMonth`, abre a transação da pessoa, resolve o último organizador usado e, nele, garante o mês, lê a primeira página de gastos, o resumo do mês, as categorias, os cartões e as pessoas de "De quem é". Depois, em transação própria, `loadOrganizerTopFor` lê "Saídas do mês" (fora pendentes e recusados) e, em organizador compartilhado, "Minha parte" pelo cálculo do saldo da pessoa; uma falha no topo deixa só o resumo da Início. A tela desenha o `MonthNav`, o `BalanceCard`, a lista e o botão (+) do `QuickAdd`. A faixa de renda pendente saiu com a renda por vínculo. Nota de 2026-12-09: o mês agora vai até `lastMonth` (`resolveMonthUpTo`), e no mês futuro o `QuickAdd` começa com uma data daquele mês (`defaultDateInMonth`).

### 7. Folha inferior com campo de texto no celular (intenção 261209-homologation-quick-wins)

```mermaid
sequenceDiagram
  participant P as Pessoa no celular
  participant B as Botao que abre
  participant R as Radix Dialog
  participant S as Dialog.Content folha
  participant K as Teclado virtual
  P->>B: toca no botao
  B->>R: open true
  R->>S: Portal, Overlay fixed inset-0 e trava a rolagem da pagina
  Note over S: fixed inset-x-0 bottom-0, max-h-100dvh, overflow-y-auto
  P->>S: toca no campo de valor ou texto
  S->>K: foco abre o teclado
  Note over K,S: o teclado cobre a viewport de layout, dvh nao encolhe e a base da folha fica atras dele
  Note over S: nenhum codigo reage a visualViewport ou interactiveWidget
```

<!-- Text fallback (estado anterior): botão -> Radix Dialog em portal -> folha fixa na base -> campo focado abre o teclado -> a base da folha fica atrás do teclado. -->

Texto alternativo: o botão abre o `Dialog` do Radix, que põe o conteúdo num portal com o fundo escurecido e trava a rolagem da página. A folha fica presa à base da tela (`fixed inset-x-0 bottom-0`), com altura máxima de `100dvh` e rolagem interna (no `QuickAdd`, `IncomeSourceForm`, `OneOffIncomeForm` e `StartingWealthForm`), de `90dvh` com rodapé fixo (`MonthIncomeDialog`) ou sem limite e sem rolagem (`CardDialog`, `InviteDialog`, `CategoryDialog`, folha de criação do `OrganizerSwitcher`). Ao focar um campo, o teclado abre. Hipótese a confirmar em aparelho: no Chrome do Android (padrão `interactive-widget=resizes-visual`) e no Safari do iOS o teclado cobre a viewport de layout sem mudá-la; `dvh` não desconta o teclado, então a base da folha, onde ficam o botão principal e às vezes o campo focado, fica atrás do teclado. `src/app/layout.tsx` não define `interactiveWidget` no `viewport` e nada em `src/` usa `visualViewport`, `env(keyboard-inset-*)` ou `scrollIntoView`. Os diálogos centralizados (`ConfirmDialog`, usado com campo pelo `DeleteAccountDialog`) usam `top-1/2 -translate-y-1/2` sem limite de altura. Nota de 2026-12-09 (intenção 261209-usability-quick-wins, leitura superficial): o `viewport` agora tem `interactiveWidget: "resizes-content"`, e o `QuickAdd` usa a utilidade `sheet-fit` de `globals.css` (e há um `ViewportFit` no UiKit); este diagrama descreve o estado anterior. Confirmado em 2026-12-11: o layout raiz monta o `ViewportFit` em toda página, que escreve `--app-vh` a partir de `visualViewport` e rola até o meio da área visível o campo focado dentro de um diálogo (`role="dialog"` ou `alertdialog`); `.sheet-fit` limita a folha a `var(--app-vh, 100dvh)`. Nota de 2026-12-14: todas as 13 folhas com campos usam `sheet-fit` e a mesma linha de classes (lista em `component-inventory.md`, UiKit); nenhuma tem animação de entrada ou saída. Nota de 2026-12-16: este diagrama e as notas acima descrevem estados anteriores; o fluxo atual, com o `Sheet` comum, o foco automático e a animação de subida, está na Interação 18.

### 8. Navegação de mês e seus limites (intenção 261209-homologation-quick-wins)

```mermaid
flowchart TD
  U["?mes=YYYY-MM no endereco"] --> RM["resolveMonth: futuro vira mes atual"]
  RM --> IN["/inicio loadHomeFor"]
  RM --> RS["/resumo loadSummaryFor e monthOverviewAction"]
  RM --> DV["/divisao loadSplitFor"]
  DV --> LS["loadSplitMonth recusa futuro income.futureMonth"]
  U --> PM["panelMonthOf: futuro vira mes atual"]
  PM --> PA["/painel e /painel/gastos"]
  PA --> CP["checkPanelMonth e checkBalanceMonth: futuro e month.invalid"]
  U --> EM["entriesMonthOf: de 2000-01 ao mes atual"]
  EM --> RE["/perfil/rendimentos"]
  NAV["MonthNav: seta proximo desativada quando month igual ou depois de currentMonth"] --> IN
  NAV --> RS
  NAV --> DV
  NAV --> PA
  NAV --> RE
  IN --> EN["ensureMonth grava ocorrencias de series ate o mes pedido, no maximo 12 meses a frente"]
  LR["getTransactionMonthRange: primeiro e ultimo mes com lancamento"] -.-> NAV
```

<!-- Text fallback: ?mes= -> resolveMonth (Início, Resumo, Divisão), panelMonthOf (Painel, Gastos do mês), entriesMonthOf (Rendimentos) -> MonthNav limita a seta; ensureMonth grava séries até 12 meses à frente. -->

Texto alternativo: o mês vem do endereço (`?mes=YYYY-MM`). Início, Resumo e Divisão passam por `resolveMonth` (`src/monthly-overview/domain/month-window.ts`), que troca mês ausente, malformado ou futuro pelo mês atual de São Paulo; a Divisão ainda recusa mês futuro no caso de uso (`income.futureMonth`). O Painel e "Gastos do mês" usam `panelMonthOf`, e o cálculo do saldo da pessoa recusa mês futuro (`checkPanelMonth`, `checkBalanceMonth`, `month.invalid`). Rendimentos usa `entriesMonthOf` (de 2000-01 ao mês atual) e um `goTo` que repete o limite. Todas essas telas usam o mesmo `MonthNav` (`src/ui-kit/MonthNav/MonthNav.tsx`), que desativa "Próximo mês" a partir de `currentMonth`; `nextMonth` de `month-window.ts` existe mas só os testes a usam. Abrir um mês na Início garante o mês (`ensureMonth`), e `app.ensure_series_month` grava as ocorrências das séries recorrentes até ele, desde que não passe de 12 meses à frente. Já existe a leitura que daria o novo limite: `LedgerPortV2.getTransactionMonthRange(organizerIds)` devolve o primeiro e o último mês com lançamento (parcelas futuras incluídas); a linha pontilhada indica que ela ainda não alimenta o `MonthNav`. Riscos desse desenho em `code-quality-assessment.md`. Nota de 2026-12-09 (intenção 261209-usability-quick-wins): o `MonthNav` agora recebe `lastMonth` e marca "Futuro"; a Início e o Resumo passam o limite calculado em `futureLimit`, a fatura passa o mês atual mais 24, e o Painel (`PanelMonthNav`, sem `lastMonth`), a Divisão e Rendimentos continuam parados no mês atual.

### 9. Compra no cartão: onde ela aparece depois de registrada (intenção 261209-usability-quick-wins)

```mermaid
sequenceDiagram
  participant P as Pessoa
  participant Q as QuickAdd
  participant H as HomeScreen
  participant SA as recordTransactionAction
  participant L as recordTransaction Ledger
  participant DB as PostgreSQL
  P->>Q: valor, categoria, Mais opcoes, cartao e parcelas
  Q->>Q: invoicePreview ou installmentPreview no navegador
  Q->>SA: amountCents total e installments com cardId e count
  SA->>L: dentro da transacao da pessoa
  L->>DB: installment_purchase e app.write_installments
  DB->>DB: gatilho grava invoice_month e counting_month de cada parcela
  L-->>SA: primeira parcela, ExpenseViewV2 com card.invoiceMonth
  SA->>SA: toItems descarta card.invoiceMonth
  SA-->>H: TransactionItem sem o mes da fatura
  alt occurredOn no mes mostrado
    H->>H: item entra na lista local
  else outro mes
    H->>H: lista nao muda
  end
  H-->>P: toast Gasto registrado com Desfazer
  Note over H: Painel e /cartoes mostram a fatura do mes do calendario via app.my_cards
```

<!-- Text fallback: QuickAdd com cartão e parcelas -> recordTransactionAction -> Ledger grava -> gatilho grava invoice_month e counting_month -> primeira parcela volta -> lista local só se a data for do mês mostrado -> toast. -->

Texto alternativo: no registro rápido, a pessoa abre "Mais opções", escolhe o cartão (começa em "Sem cartão") e, se quiser, "Parcelar no cartão". Antes de salvar, o navegador já sabe a fatura: "Entra na fatura de [mês]" para compra sem parcelas (`invoicePreview`, `QuickAdd.tsx` L291) e a prévia das parcelas (`installmentPreview`). A ação grava; o banco escreve as parcelas e o gatilho do cartão grava, em cada uma, `invoice_month` e `counting_month`. O Ledger devolve a primeira parcela, cujo `ExpenseViewV2.card.invoiceMonth` existe, mas `toItems` (`src/app/_server/use-cases.ts`) monta o `TransactionItem` sem ele. A Início só põe o item na lista se a data dele for do mês mostrado (`HomeScreen.tsx` L299 a L303) e mostra sempre o toast "Gasto registrado." (`APP_MESSAGES.recorded`) com "Desfazer", a única ação que o `Toast` comporta. Resultado: uma compra parcelada cuja primeira parcela cai na fatura seguinte não aparece em lugar nenhum da Início; o bloco "Cartões" do Painel e `/cartoes` mostram a fatura do mês do calendário (`app.my_cards`), não a que recebeu a compra; e o Painel não vai a meses futuros. Uma compra sem parcelas no cartão feita depois do fechamento tem a data deste mês, entra na lista local, mas o servidor a lista no mês seguinte (`counting_month`): ela some na próxima leitura da Início. O link da fatura já existe como função (`invoiceHref`, `CardList.tsx` L30), e a fatura alcança 24 meses à frente. Nota de 2026-12-11 (intenção 261211-sales-landing-page): o toast mudou. A Início e o Painel chamam `recordedToastOf` (`src/app/(app)/recorded-toast.ts`) com o mês da fatura calculado no registro rápido (`RecordedInfo.card`): "Compra lançada na fatura de [mês]." ou "N parcelas a partir da fatura de [mês].", com o link "Ver fatura" (`toast-invoice`) antes de "Desfazer", por 8 s; sem cartão, "Gasto registrado." por 5 s. O `Toast` agora aceita um link além da ação. A lista local da Início e a "fatura atual" de `app.my_cards` não foram revarridas.

### 10. Onde se registra um gasto (intenção 261209-usability-quick-wins)

```mermaid
flowchart LR
  PA["/painel sem botao (+)"] -->|linha de organizador| IN["/inicio do organizador atual"]
  IN --> LH["loadHomeFor: organizador, categorias, pessoas, cartoes e organizadores"]
  LH --> HS["HomeScreen com fab-add"]
  HS --> QA["QuickAdd carregado por next/dynamic depois da primeira pintura"]
  QA --> RO["recordOptionsAction ao trocar o organizador"]
  QA --> RT["recordTransactionAction revalida /cartoes, /divisao e o painel"]
```

<!-- Text fallback (estado de 2026-12-09): Painel sem (+) -> linha de organizador -> Início (loadHomeFor) -> fab-add -> QuickAdd carregado depois -> recordOptionsAction e recordTransactionAction. -->

Texto alternativo: o Painel (`/painel`), primeira tela depois de entrar, não tem botão (+). Para registrar, a pessoa abre um organizador pela linha de "Gastos por organizador" e cai na Início, que carrega numa transação o organizador atual, as categorias por uso, as pessoas de "De quem é", os cartões e a lista de organizadores (`loadHomeFor`); só então o botão `fab-add` abre o `QuickAdd`, carregado depois da primeira pintura (NFR1.1, NFR1.2). Dentro do formulário, "Hoje · Casa" troca o organizador e busca categorias e pessoas por `recordOptionsAction`. A ação de gravar já revalida `/cartoes`, `/divisao` e o saldo do painel (`revalidateBalance`). O Painel tem testes da primeira parte da resposta (`painel/first-part.test.ts`, NFR1.40): o seletor de mês sai antes dos blocos. Nota de 2026-12-11 (intenção 261211-sales-landing-page): o diagrama descreve o estado de 2026-12-09. Hoje o Painel tem o seu (+) (`PanelQuickAdd`, fora dos blocos e dos `Suspense`), que no primeiro toque busca o contexto (`panelRecordContextAction`: organizadores, Pessoal, cartões e benefícios) e as opções do organizador do último registro deste aparelho (`readLastRecord`, ou o Pessoal), carrega o `QuickAdd` por `next/dynamic` sem SSR e, depois de gravar, mostra o toast de `recordedToastOf` ("Ver fatura" e "Desfazer") e relê o Painel (`router.refresh()`).

### 11. Navegação entre as telas (intenção 261209-usability-quick-wins)

```mermaid
flowchart TD
  L["(app)/layout.tsx so com AppShell"] --> PA["/painel: marca e Perfil"]
  PA -->|bloco Cartoes, linha| FA["/cartoes/id/fatura: volta para Cartoes"]
  PA -->|Ver pendencias| PE["/pendencias: volta para Painel"]
  PA -->|Ver todos| GA["/painel/gastos: volta para Painel"]
  PA -->|linha de organizador| IN["/inicio: Painel, Perfil e abas"]
  IN --> RE["/resumo: volta para Painel"]
  IN --> PF["/perfil: volta para /inicio"]
  PF -->|item Cartoes| CA["/cartoes: sem volta nem navegacao"]
  FA --> CA
  BV["/boas-vindas fora do grupo (app)"] --> PA
```

<!-- Text fallback (estado de 2026-12-09): layout (app) só com AppShell -> Painel leva a fatura, Pendências, Gastos do mês e Início -> Início leva a Resumo e Perfil -> Perfil leva a Cartões, sem volta; boas-vindas fora do grupo. -->

Texto alternativo: o layout do grupo `(app)` só envolve as telas no `AppShell` (coluna de até 480 px, `pb-28`); não há navegação comum. O Painel tem a marca e o atalho do Perfil. "< Painel" (`PanelLink`) aparece na Início, em "Gastos do mês", em Pendências e no Resumo. O Perfil volta para `/inicio`. A fatura volta para `/cartoes`. `/cartoes` só tem o título "Cartões" (`CardsScreen.tsx` L93): quem chega pelo Perfil ou pela fatura não tem volta nem caminho para o Painel além do botão do navegador. O bloco "Cartões" do Painel leva direto à fatura, nunca a `/cartoes`. `/boas-vindas` está fora do grupo `(app)` e monta o próprio `AppShell`. Na base da tela já há camadas fixas com deslocamentos próprios: o (+) da Início (`fixed bottom-6 z-30`), o toast (`fixed bottom-24 z-50`), o rodapé `sticky bottom-0` de "Gastos do mês" e as folhas inferiores (`z-50` e acima). Nota de 2026-12-11 (intenção 261211-sales-landing-page): o diagrama descreve o estado de 2026-12-09. Hoje existe o `BottomNav` (`src/ui-kit/BottomNav/`, `fixed bottom-0 z-30`, quatro destinos: Painel `/painel`, Lançamentos `/inicio`, Cartões `/cartoes`, Perfil `/perfil`, com `aria-current="page"` no destino da tela e escondido em `/lancamentos/*`), montado pelo layout do grupo `(app)`; quando ele está na página, `globals.css` põe `--bottom-nav-offset` (4rem mais a área segura) e o `AppShell` soma essa altura ao espaço de baixo. `/boas-vindas` e as páginas públicas ficam fora do grupo e não mostram a barra. Nota de 2026-12-14: entre a barra e o conteúdo pode haver também o `CookieNotice` (`fixed`, acima da barra), que soma a sua altura a `--bottom-nav-offset` por `--cookie-notice-offset`; o mapa completo das cascas está em `component-inventory.md` (Web App, "Mapa visual das rotas"). Nota de 2026-12-16: as camadas agora vêm de tokens (`--layer-bar` 30, `--layer-cookie-notice` 31, `--layer-fab` 32, `--layer-toast` 45, `--layer-sheet` 50; o (+) da Início usa `z-(--layer-fab)`).

### 12. Linha do Painel de um gasto aguardando confirmação (intenção 261209-usability-quick-wins)

```mermaid
flowchart LR
  E["gasto Só de nome, confirmacao pending"] --> M["monthExpenseLines: markOf pending, whole false"]
  M --> V["myValueCents 0 e amountCents com o valor inteiro"]
  V --> X["ExpenseLines: counts false e amountCents igual a myValueCents"]
  X --> R["TransactionRow: formatBRL de 0, R$ 0,00 sem sinal, com a marca aguardando sua confirmacao"]
```

<!-- Text fallback: gasto pendente -> monthExpenseLines dá myValueCents 0 -> ExpenseLines passa só myValueCents com counts false -> TransactionRow mostra R$ 0,00 com a marca. -->

Texto alternativo: no saldo da pessoa, um gasto "Só de [nome]" ainda pendente não conta para ninguém: `monthExpenseLines` (`src/personal-balance/domain/expense-lines.ts` L38 e L39, L100 a L102) dá a ele `myValueCents = 0` e a marca `pending-mine` ou `pending-other`, mantendo o valor inteiro em `amountCents` (`MonthExpenseLineV1`). `ExpenseLines` (`src/app/(app)/painel/ExpenseLines.tsx` L22 e L29) passa só `myValueCents` ao `TransactionRow`, com `counts = false`, e o `TransactionRow` (L135) escreve `formatBRL(0)`, "R$ 0,00", sem o sinal de menos, ao lado de "aguardando sua confirmação". O mesmo vale para recusados, "Só de [outra pessoa]" e "Dividida, a Divisão ainda espera". As linhas precisam continuar somando a parte da pessoa (o rodapé e a conferência em `reconcile.ts`), então mostrar o valor inteiro é mudança só de exibição.

### 13. Visitante sem sessão chega ao produto (intenção 261211-sales-landing-page)

```mermaid
sequenceDiagram
  participant V as Visitante sem sessao
  participant PX as proxy
  participant RP as RootPage em /
  participant PA as /painel
  participant EN as /entrar
  participant CC as /criar-conta
  participant SA as signUp
  participant SB as Supabase Auth
  V->>PX: GET /
  PX->>PX: correlacao, identityOf sem cookie da null
  Note over PX: / nao e prefixo protegido, segue
  PX->>RP: request
  RP-->>V: redirect /painel
  V->>PX: GET /painel
  PX-->>V: redirect /entrar, pois prefixo protegido sem sessao
  V->>EN: GET /entrar
  EN-->>V: InviteBanner, SignInForm e Entrar com Google
  V->>CC: link Criar conta
  CC-->>V: SignUpForm com textos legais em vigor
  V->>SA: email, senha, nome e caixa de aceite
  SA->>SA: confere origem, valida e limita por endereco
  SA->>SB: signUp com aceite em user_metadata e emailRedirectTo
  SB-->>V: email de confirmacao
  SA-->>V: Confira seu email com Reenviar link
```

<!-- Text fallback: visitante sem sessão -> GET / -> proxy (correlação, identidade nula, / não protegido) -> RootPage redireciona para /painel -> proxy redireciona para /entrar -> Criar conta -> signUp (origem, validação, limite, aceite) -> Supabase envia o email de confirmação. -->

Texto alternativo: o visitante pede `/`. O `proxy` gera o id de correlação e tenta ler a identidade (sem cookie, nenhuma); como `/` não está em `PROTECTED_PREFIXES`, a página raiz roda e só redireciona para `/painel` (`src/app/page.tsx`). Em `/painel`, prefixo protegido, o `proxy` manda quem não tem sessão para `/entrar`. A tela de entrar mostra a faixa de convite (se houver o cookie de convite), o formulário de email e senha, "Esqueci minha senha", "Criar conta" e "Entrar com Google" (formulário POST para `/auth/google`). Em `/criar-conta`, o servidor lê os textos legais em vigor e o formulário pede email, senha, "Como você quer ser chamado?" e a caixa "Li e aceito a política de privacidade e os termos de uso" (cada nome abre o texto num diálogo). A ação `signUp` confere a origem, valida tudo de novo (inclusive a caixa), aplica o limite por endereço e chama o `signUp` do Supabase com o aceite das versões atuais nos metadados e o endereço de volta da confirmação; a resposta é a mesma exista ou não a conta (BR1.4). Quem já tem sessão e pede `/` vai para `/painel`, que pode mandá-la para `/boas-vindas` (sem renda, patrimônio nem "Fazer depois") ou o `proxy` para `/antes-de-comecar` (aceite pendente). As páginas `/termos-de-uso` e `/politica-de-privacidade` são públicas, leem a versão em vigor e sempre oferecem "Voltar para Entrar". Não há página de apresentação do produto; uma página nova em `/` ou noutro caminho público não passa por nenhuma exigência do `proxy` além da correlação, da origem nas escritas e da leitura da identidade. Nota de 2026-12-13: este diagrama descreve o estado de 2026-12-11; desde o commit `4de02c7`, `/` mostra a página de apresentação ao visitante (não relido nesta execução). Relido em 2026-12-14: a `RootPage` desenha a `LandingPage` para o visitante (com "Entrar" e "Criar conta grátis" no cabeçalho, no início e no fechamento) e só redireciona para `/painel` quem tem sessão; o resto do fluxo, de `/entrar` e `/criar-conta` em diante, não foi relido.

### 14. O que o `proxy` exige de um pedido (intenção 261213-pre-release-admin)

```mermaid
flowchart TD
  R["Pedido"] --> O{"Escrita de outra origem?"}
  O -->|sim| F403["403 sem efeito"]
  O -->|nao| P{"Caminho em PROTECTED_PREFIXES?"}
  P -->|sim| NA["exige sessao e aceite"]
  P -->|nao| S{"Caminho em SESSION_ONLY_PATHS?"}
  S -->|sim| NS["exige so sessao"]
  S -->|nao| PUB["segue sem exigencia: inclui /cartoes e /investimentos"]
  NA --> IDLE{"session_meta assinado com lu acima de 720 h?"}
  NS --> IDLE
  IDLE -->|sim| OUT["signOut local, limpa cookies, /entrar"]
  IDLE -->|nao| ID{"Identidade valida?"}
  ID -->|nao| EN["/entrar"]
  ID -->|sim| META["le ou cria session_meta: 1 consulta do ultimo aceite por sessao"]
  META --> ACC{"Aceite pendente e caminho protegido?"}
  ACC -->|GET| ABC["/antes-de-comecar"]
  ACC -->|Server Action| HDR["segue com x-acceptance-pending: a acao recusa"]
  ACC -->|outra escrita| F403B["403"]
  ACC -->|nao| NEXT["segue"]
  PUB --> PAGE["a pagina de /cartoes ou /investimentos so confere getIdentity"]
```

<!-- Text fallback: pedido -> escrita de outra origem dá 403 -> prefixo protegido exige sessão e aceite; caminho só de sessão exige sessão; o resto segue sem exigência, inclusive /cartoes e /investimentos -> nos exigidos: inatividade acima de 720 h encerra a sessão; sem identidade vai a /entrar; com identidade lê ou cria session_meta -> aceite pendente manda GET para /antes-de-comecar, Server Action segue com x-acceptance-pending, outra escrita recebe 403 -> /cartoes e /investimentos só conferem getIdentity na página. -->

Texto alternativo: o `proxy` (`src/proxy.ts`, relido em 2026-12-13) gera o id de correlação, apaga qualquer `x-acceptance-pending` vindo do navegador e recusa com 403 a escrita de outra origem. Depois decide pelo caminho: `needsAcceptance` vale nos `PROTECTED_PREFIXES` (`/painel`, `/pendencias`, `/boas-vindas`, `/inicio`, `/perfil`, `/membros`, `/lancamentos`, `/resumo`, `/divisao`, `/vr-va`, com as subpáginas, pela regra `path === prefixo` ou `path.startsWith(prefixo + "/")`), e `needsSession` vale também em `/antes-de-comecar` e `/nova-senha`. Só nesses caminhos o `proxy` aplica, antes de qualquer renovação do token, a inatividade de 30 dias (BR21.12: `session_meta` assinado com HMAC-SHA256 e `SESSION_META_SECRET`, `lu` mais antigo que 720 h encerra a sessão neste aparelho e vai a `/entrar`); exige identidade; e lê o último aceite uma vez por sessão (`latestAcceptanceFor`, pela transação da pessoa), gravando `{sid, pv, tv, lu}` no cookie e regravando `lu` no máximo uma vez por hora. Com versões aceitas diferentes das atuais (`currentVersions(now)` do catálogo legal), um GET vai a `/antes-de-comecar`, uma Server Action segue com `x-acceptance-pending: 1` (o handler recusa sem efeito, `app-handlers.ts` L139) e outra escrita recebe 403. `/cartoes` (com `/cartoes/[cardId]/fatura`) e `/investimentos` caem no ramo sem exigência: a página só confere o token (`getIdentity` e `redirect("/entrar")`), então quem tem aceite pendente usa essas telas e grava por elas sem passar por "Antes de começar", e o cookie de inatividade não é conferido nem renovado ali. Continuam valendo, no banco, a sessão viva conferida em toda transação (`private.assert_live_session`) e a tarefa diária `private.revoke_idle_sessions` (06:15 UTC), que apaga sessões sem renovação há 30 dias. Acrescentar os dois prefixos à lista fecha a brecha; `src/proxy.test.ts` já tem o padrão de teste usado para `/vr-va`. Nota de 2026-12-14: a brecha foi fechada pela intenção 261213 (`/cartoes`, `/investimentos` e `/admin` em `PROTECTED_PREFIXES`, L59 a L63); o diagrama descreve o estado de 2026-12-13. Uma Server Action montada numa página pública (por exemplo um atalho de tema na apresentação) segue o ramo sem exigência, porque o `proxy` decide pelo caminho da página.

### 15. Alerta diário de indicadores (intenção 261213-pre-release-admin)

```mermaid
sequenceDiagram
  participant GH as GitHub Actions indicators.yml
  participant SC as check-daily-indicators.mjs
  participant PG as Postgres de producao no pooler em modo sessao
  participant OW as Dono do repositorio
  GH->>GH: agenda 11:00 UTC ou manual, so em main, ambiente producao
  GH->>GH: monta INDICATORS_DB_URL como postgres.ref com SUPABASE_DB_PASSWORD e mascara
  GH->>SC: node scripts/check-daily-indicators.mjs
  SC->>PG: select agregados de private.request_metric do dia anterior em Brasilia
  PG-->>SC: pedidos, inesperados, registros, p95 do registro
  SC->>SC: evaluate contra LIMITS
  SC-->>GH: linhas no log e no resumo da execucao, codigo 0 ou 1
  GH-->>OW: email do GitHub quando a execucao agendada falha
```

<!-- Text fallback: indicators.yml (11:00 UTC ou manual, só em main, ambiente producao) monta a URL do dono do banco no pooler em modo sessão -> check-daily-indicators.mjs lê os agregados do dia anterior em private.request_metric -> avalia contra os limites -> escreve no log e no resumo e sai com 0 ou 1 -> o GitHub manda email ao dono quando a execução agendada falha. -->

Texto alternativo: o fluxo `.github/workflows/indicators.yml` roda todo dia às 11:00 UTC (08:00 em Brasília) e sob pedido, só quando `github.ref_name == 'main'` e no ambiente `producao`; ele faz `npm ci --omit=dev` e monta `INDICATORS_DB_URL` com o usuário `postgres.<SUPABASE_PROJECT_REF>` (dono do banco), a senha `SUPABASE_DB_PASSWORD`, o host `SUPABASE_POOLER_HOST` na porta 5432 (modo sessão) e `sslmode=require`, mascarada no log. O script `scripts/check-daily-indicators.mjs` abre uma conexão (`postgres`, `max: 1`, `prepare: false`), lê numa consulta só os agregados do dia anterior no fuso de Brasília em `private.request_metric` (total de pedidos, `outcome = 'unexpected'`, pedidos das rotas de registro `action:recordTransaction` e `transaction.record`, e o p95 de `duration_ms` delas) e avalia contra `LIMITS`: alerta se os erros inesperados passam de 0,5% com pelo menos 3, ou se o p95 do registro passa de 600 ms com pelo menos 20 registros. Escreve as linhas no log e no resumo da execução (`GITHUB_STEP_SUMMARY`), sem rota nem pessoa, e sai com 1 quando há alerta, quando falta `INDICATORS_DB_URL` ou quando a leitura falha (só o tipo do erro é impresso, porque a mensagem pode trazer o host); o GitHub manda email ao dono quando uma execução agendada falha. `private.request_metric` guarda só dia, rota, resultado e duração, escrita por `private.record_metric` depois de cada resposta, com retenção de 90 dias. Nada mede homologação, e nada conta pessoas, aceites, organizadores, convites ou gastos.

### 16. Trocar o tema hoje (intenção 261214-brand-identity)

```mermaid
sequenceDiagram
  participant P as Pessoa
  participant L as layout.tsx no servidor
  participant TS as ThemeSelector no Perfil
  participant H as html
  participant SA as setThemeAction
  participant HD as handleSetTheme
  participant CK as cookie theme HTTP-only
  L->>CK: le theme, parseTheme, ausente vira automatic
  L->>H: classe light, dark ou nenhuma antes da primeira pintura
  Note over H: sem classe, o CSS segue prefers-color-scheme
  P->>TS: escolhe Automatico, Claro ou Escuro
  TS->>H: applyTheme troca as classes na hora
  TS->>SA: theme numa transicao
  SA->>HD: meta e jar
  HD->>HD: isSameOrigin e isTheme, sem exigir identidade
  HD->>CK: grava theme por um ano, httpOnly, secure, lax
  SA->>L: revalidatePath do layout inteiro
  alt servidor nao guardou
    SA-->>TS: ok false
    TS->>H: volta a escolha anterior
  end
  Note over L: themeColor da barra do navegador segue so prefers-color-scheme
```

<!-- Text fallback: o layout raiz lê o cookie theme e põe light, dark ou nenhuma classe em html antes da primeira pintura; no Perfil, o ThemeSelector troca a classe na hora e chama setThemeAction; handleSetTheme confere a origem e o valor, sem exigir identidade, e grava o cookie HTTP-only por um ano; a ação revalida o layout; se falhar, o seletor volta a escolha anterior; a cor da barra do navegador segue só a preferência do aparelho. -->

Texto alternativo: em todo pedido, o layout raiz (`src/app/layout.tsx`) lê o cookie `theme`; `parseTheme` transforma ausência ou valor desconhecido em "Automático", e `themeClassName` dá `.light`, `.dark` ou nenhuma classe a `<html>`, antes da primeira pintura, sem piscar. Sem classe, `tokens.css` segue `prefers-color-scheme` (o bloco `@media` só vale para `:root:not(.light)`), e a variante `dark:` do Tailwind (`@custom-variant dark` em `globals.css`) acompanha. O único lugar de escolha é o item "Tema" do Perfil (`ThemeItem`, ordem 60), um grupo de três opções (`ThemeSelector`, `RadioGroup` do Radix). Ao escolher, o seletor troca a classe de `<html>` no navegador e chama `setThemeAction` numa transição; `handleSetTheme` (`src/app/(app)/perfil/account-handlers.ts`) confere só a origem e o valor, grava o cookie (`path /`, `lax`, `secure`, `httpOnly`, um ano) e a ação revalida o layout inteiro; se o servidor não guardar, a escolha volta. O `viewport.themeColor` do layout usa `#f5f4f2` e `#141416` só pela `media` `prefers-color-scheme`, sem olhar o cookie. Para um atalho de sol e lua de dois estados: o navegador não consegue ler o cookie (HTTP-only), então o estado inicial precisa vir do servidor (como o Perfil faz) ou da classe de `<html>`; "Automático" não tem lugar num botão de dois estados, e a ordem de três estados ou a forma de voltar ao automático é decisão de produto; a mesma ação funciona em qualquer página que a monte, inclusive as públicas, porque não exige identidade, e o `proxy` decide pelo caminho da página (Interação 14). Testes que fixam o fluxo: `ThemeSelector.test.tsx` e `e2e/u7/a11y-keyboard.spec.ts` (três opções, setas, cookie e recarga). Nota de 2026-12-16: o layout raiz agora exporta `generateViewport()` (L46 a L60), que lê o cookie de tema: em "Automático", `themeColor` segue `prefers-color-scheme` com `THEME_BAR_COLORS`; em "Claro" ou "Escuro", uma cor só. A última nota do diagrama ("segue só prefers-color-scheme") descreve 2026-12-14.

### 17. Do token à tela (intenção 261214-brand-identity)

```mermaid
flowchart TD
  T1["tokens.css: cores cruas graphite e coral"] --> T2["tokens.css: tokens semanticos claro, escuro do aparelho e .dark"]
  T2 --> G["globals.css: @theme inline expoe --color-*, --font-*, --radius-*, --shadow-card"]
  F["layout.tsx: next/font Fraunces e Inter"] --> G
  G --> U["classes do Tailwind: bg-card, text-muted-foreground, bg-gold, font-display, rounded-lg"]
  U --> K["UiKit: Button com cva, AppShell, BottomNav, folhas, listas, cartoes"]
  U --> S["Telas de src/app: tamanhos em pixels e composicao no JSX"]
  K --> S
  T1 -.->|tokens crus| B["BrandLockup, Button gold, celular da apresentacao"]
  X["cores fixas fora do CSS"] -.-> I["icon.svg, opengraph-image, themeColor, bg-black/40, emails"]
  TT["tokens.test.ts"] -.->|confere valores e contraste| T2
```

<!-- Text fallback: tokens.css define as cores cruas e os tokens semânticos claro, escuro do aparelho e .dark; globals.css expõe tudo ao Tailwind com @theme inline, junto das fontes do next/font; componentes do UiKit e telas usam as classes semânticas, e as telas escrevem tamanhos em pixels; BrandLockup, a variante gold do Button e o celular da apresentação leem os tokens crus; favicon, imagem de compartilhamento, themeColor, sobreposições e emails têm cores fixas fora do CSS; tokens.test.ts confere valores e contraste dos tokens semânticos. -->

Texto alternativo: as cores nascem em `src/ui-kit/tokens.css` em dois níveis: cores cruas da marca (`--graphite-*`, `--coral-*` e os nomes antigos `--gold-500`, `--gold-300`, `--ivory-100`, `--ink-900`, iguais nos dois temas) e tokens semânticos (`--background`, `--card`, `--primary`, `--gold`, `--chart-1..5` e outros), escritos três vezes: claro, escuro do aparelho e escuro escolhido. `src/app/globals.css` expõe os semânticos ao Tailwind (`@theme inline`), junto das famílias (`--font-sans`, `--font-display`, que vêm das variáveis do `next/font` aplicadas em `<html>`), dos raios e da sombra. Os componentes do UiKit e as telas usam só as classes geradas; os tamanhos de texto e espaços são escritos em pixels ou na escala padrão do Tailwind, direto no JSX. Fora desse caminho ficam: os tokens crus lidos pelo `BrandLockup`, pela variante `gold` do `Button` e pelo celular da apresentação; e as cores escritas à mão em `icon.svg`, `opengraph-image.tsx`, `viewport.themeColor`, nas sobreposições `bg-black/40` e nos emails. `tokens.test.ts` confere os valores e o contraste dos tokens semânticos e proíbe os verdes antigos; não confere as cores fora do CSS. Trocar a paleta pelos tokens muda quase toda a interface de uma vez; trocar a tipografia ou a escala pede mexer em cada componente, porque não há escala nomeada. Nota de 2026-12-16: as fontes do diagrama agora são Shantell Sans e Atkinson Hyperlegible Next, a escala `type-*` existe e a sobreposição do `Sheet` usa `bg-overlay` (ver `technology-stack.md`, nota de 2026-12-16).

### 18. Abrir a folha "Novo gasto" e o teclado do celular (intenção 261215-keyboard-and-date)

Nota de 2026-12-20: o diagrama e o texto abaixo descrevem o estado de 2026-12-16, anterior à correção. Hoje (commit `d290546`, percorrido): o `QuickAdd` abre com `initialFocus="sheet"`, então nenhum campo recebe o foco e o teclado só abre quando a pessoa toca no valor (`inputMode="numeric"`); o `ViewportFit` ouve `resize` e `scroll` da `visualViewport` e publica `--app-vh` e `--keyboard-inset`; `sheet-fit` usa `bottom: var(--keyboard-inset, 0px)`, o que deixa a base da folha logo acima do teclado também no Safari do iOS; e o campo em foco é trazido à vista rolando só o corpo da folha. As outras folhas continuam focando o primeiro campo ao abrir. Não conferido aqui num aparelho.

```mermaid
sequenceDiagram
  participant P as Pessoa no celular
  participant FAB as Botao (+) da Inicio ou do Painel
  participant QA as QuickAdd
  participant SH as Sheet com Radix Dialog
  participant VF as ViewportFit no layout raiz
  participant NAV as Navegador e teclado
  P->>FAB: toca no (+)
  FAB->>QA: open true, QuickAdd ja carregado por next/dynamic
  QA->>SH: Sheet title Novo gasto, testId quick-add
  SH->>SH: Portal, sobreposicao, trava a rolagem da pagina
  SH->>SH: conteudo fixed inset-x-0 bottom-0, sheet-fit, motion-sheet sobe de translateY 100 por cento em 240 ms
  SH->>QA: onOpenAutoFocus impede o padrao e foca o primeiro campo, o valor com inputMode decimal
  QA->>NAV: foco no campo abre o teclado numerico durante a subida
  NAV->>VF: focusin num campo dentro de role dialog, agenda 350 ms
  alt navegador redimensiona a viewport de layout, Chrome do Android com resizes-content
    NAV->>VF: visualViewport resize
    VF->>VF: --app-vh recebe a altura visivel
    VF->>NAV: scrollIntoView block center no campo focado
    Note over SH,NAV: a viewport de layout encolhe e bottom-0 fica acima do teclado
  else teclado cobre a pagina sem redimensionar, Safari do iOS ignora interactive-widget
    NAV->>NAV: desloca a area visivel para mostrar o campo focado
    NAV->>VF: visualViewport resize com altura menor
    VF->>VF: --app-vh encolhe e a folha fica mais baixa
    VF->>NAV: scrollIntoView block center rola os ancestrais, inclusive o documento
    Note over SH,NAV: hipotese: bottom-0 continua na base da viewport de layout, atras do teclado, e a pagina inteira parece subir
  end
```

<!-- Text fallback: o (+) abre o QuickAdd; o Sheet abre o Dialog do Radix, trava a página e sobe a folha presa à base da viewport de layout em 240 ms; ao abrir, o Sheet foca o primeiro campo, o valor com teclado numérico, e o teclado abre durante a subida; o ViewportFit recebe o focusin e espera a mudança de altura ou 350 ms. Onde o navegador redimensiona a viewport de layout (Chrome do Android com resizes-content), a folha fica acima do teclado e o campo é centralizado. Onde o teclado cobre a página sem redimensionar (Safari do iOS), o navegador desloca a área visível, --app-vh encolhe a altura máxima, e o scrollIntoView rola também o documento; hipótese: a base da folha fica atrás do teclado e a página inteira parece subir. -->

Texto alternativo: o (+) da Início (`HomeScreen.tsx` L196 a L199 e L278 a L288) ou do Painel (`PanelQuickAdd.tsx` L128 a L166) abre o `QuickAdd`, que se desenha dentro do `Sheet` (`QuickAdd.tsx` L518 a L525). O `Sheet` abre o `Dialog` do Radix (portal, sobreposição, rolagem da página travada) e põe o conteúdo `fixed inset-x-0 bottom-0` com `sheet-fit` (`max-height: var(--app-vh, 100dvh)`, rolagem própria) e `motion-sheet`, que sobe de `translateY(100%)` em `--motion-enter` (240 ms; `globals.css` L186 a L189 e L231 a L232). No mesmo instante, `onOpenAutoFocus` (`Sheet.tsx` L95 a L102) impede o foco padrão do Radix e foca o primeiro `input`, `select` ou `textarea` do corpo; no `QuickAdd` é o `AmountField` (`QuickAdd.tsx` L582 a L592; `AmountField.tsx` L58 a L64, `type="text"`, `inputMode="decimal"`), então o teclado numérico abre sozinho enquanto a folha ainda está subindo. O `ViewportFit` (`ViewportFit.tsx` L47 a L52) vê o `focusin` num campo dentro de `role="dialog"` e espera a próxima mudança de altura da `visualViewport` ou 350 ms para chamar `scrollIntoView({ block: "center" })` (L22 a L25), que rola todos os ancestrais roláveis do campo, não só o corpo da folha. O que acontece depois depende do navegador. (a) Onde o `interactiveWidget: "resizes-content"` vale (Chrome do Android), a viewport de layout encolhe, `bottom-0` fica logo acima do teclado, `--app-vh` limita a altura e o campo vai para o meio: a folha "sobe" junto com o teclado, que é o comportamento esperado. (b) Onde o teclado cobre a página sem redimensionar (o Safari do iOS ignora `interactive-widget`; também um aplicativo instalado ou um navegador que não o suporte), a folha continua presa à base da viewport de layout, atrás do teclado; `--app-vh` só encolhe a altura máxima (a folha fica mais baixa, não mais alta), nada lê `visualViewport.offsetTop`, e o navegador e o `scrollIntoView` deslocam a área visível e o documento para mostrar o campo. **Hipótese para o relato "a folha sobe e o teclado cobre os campos"**: o caso (b), em que a página inteira parece subir e a parte de baixo da folha (categorias, "Hoje · [organizador]", "Mais opções") e o rodapé com "Registrar" ficam atrás do teclado; confirmar no aparelho e no navegador da pessoa antes de escolher a correção. Duas caixas roláveis aninhadas (o próprio `Dialog.Content` com `sheet-fit`, que tem `overflow-y: auto`, e o corpo com `overflow-y-auto`, `Sheet.tsx` L108 a L113 e L133 a L139) podem fazer o `scrollIntoView` rolar a caixa de fora em vez da de dentro. O mesmo `Sheet` e o mesmo `ViewportFit` servem às 13 folhas com campos, então uma correção ali alcança todas. Os testes de hoje só imitam o caso (a): `e2e/quick-wins/keyboard.spec.ts` encolhe a janela para 412 x 400 (ver `code-quality-assessment.md`, Riscos para a intenção 261215-keyboard-and-date).

### 19. Escolher a data do gasto no registro rápido (intenção 261215-keyboard-and-date)

Nota de 2026-12-20: o diagrama e o texto abaixo descrevem o estado de 2026-12-16. Hoje (commit `d290546`, percorrido) a data fica à vista na linha "Quando", pelo `DateField` comum (`QuickAdd.tsx` L653): "Hoje", "Ontem" e "Outra data" (o calendário do próprio celular sobre a pílula), com a data escolhida escrita ao lado e o mesmo limite de 12 meses; e o organizador tem o seu controle ("Organizador: Casa", ainda com o testid `quick-add-context`), separado da data. O formato gravado não mudou.

```mermaid
flowchart TD
  O["Inicio ou Painel passam today e defaultDate"] --> SD["startDate: defaultDate ou today, L260"]
  SD --> DS["estado date, L277"]
  DS --> LB["botao quick-add-context: dayLabel da data e o organizador, Hoje ponto Casa, L515 e L642 a L653"]
  LB -->|toque abre contextOpen| PN["painel com Data e Organizador, L702 a L731"]
  PN --> IN["input type date nativo record-date, max 12 meses a frente, sem min, L706 a L714"]
  IN -->|onChange vazio volta para startDate| DS
  IN -->|seletor nativo do sistema| NS["calendario ou rodas do Android ou do iOS"]
  DS --> SUB["inputOf: occurredOn igual a date ou today, L464"]
  SUB --> SRV["recordTransactionAction valida date.tooFar"]
```

<!-- Text fallback: a Início ou o Painel passam today e defaultDate; startDate é defaultDate ou today; a data fica no estado date; o botão quick-add-context mostra "Hoje · Casa" (dayLabel e organizador); ao tocar, abre um painel com Data e Organizador; a data é um input type date nativo com max de 12 meses à frente e sem min; apagar volta para startDate; o seletor é o do sistema; ao gravar, occurredOn é a data ou hoje; o servidor valida date.tooFar. -->

Texto alternativo: a Início e o Painel passam ao `QuickAdd` o dia de hoje (`today`) e, num mês futuro da Início, um dia daquele mês (`defaultDate`). A data começa em `startDate` (`QuickAdd.tsx` L260) e fica no estado `date` (L277). Ela não aparece como campo: o único sinal é o botão `quick-add-context` (L642 a L653), um texto com seta que diz "[Hoje | Ontem | dd/mm] · [organizador]" (`contextLabel` L515, com `dayLabel` de `group-by-day.ts` L10 a L14), abaixo das categorias e ao lado do seletor de cartão. Ao tocar nele (`contextOpen`, L278), abre-se um painel com dois campos: "Data" (L702 a L715), um `<input type="date">` nativo (`record-date`) com `max` no mesmo dia 12 meses à frente (`maxDate`, L198 a L200), sem `min`, que volta para `startDate` quando é apagado (L712), estilizado com classes próprias (não usa `FIELD_CONTROL`); e "Organizador" (L716 a L731). O mesmo botão serve, então, para trocar a data e para trocar o organizador, e o seletor que abre é o do sistema (calendário no Android, rodas no iOS), sem texto de ajuda nem atalhos como "Ontem". O painel só existe quando a tela recebe `today`; sem ele, a linha é um texto fixo "Hoje · [organizador]" sem escolha de data, e o seletor de organizador só aparece com mais de um organizador. Ao gravar, `inputOf` manda `occurredOn` como `date` ou hoje (L464), e o servidor recusa datas além da janela (`date.tooFar`). Testes que fixam o desenho: `QuickAdd.test.tsx` L277 a L284 e L361 a L366 (abrir "Hoje · Casa", `record-date`, `max`, apagar) e os ponta a ponta que clicam `quick-add-context` (lista em `code-structure.md`, Arquivos centrais para a intenção 261215-keyboard-and-date). Os outros cinco campos de data do produto estão em `component-inventory.md` (UiKit, "Campos de data").

### 20. Primeiro uso, do cadastro ao organizador compartilhado (intenção 261220-guided-onboarding)

```mermaid
flowchart TD
  LP["/ apresentacao: Criar conta gratis"] --> CC["/criar-conta: email, senha, nome e aceite"]
  LP --> EN["/entrar: email e senha ou Entrar com Google"]
  CC --> CE["Confira seu email"]
  CE -->|link do email| CF["/auth/confirmar: ativa a conta e cria o Pessoal"]
  EN -->|Google, primeiro acesso| AC["/antes-de-comecar: aceite da politica e dos termos"]
  CF --> PA{"/painel sem mes: tem renda, patrimonio ou Fazer depois?"}
  EN -->|conta com aceite em dia| PA
  AC --> PA
  PA -->|nada disso| BV["/boas-vindas: so renda e patrimonio"]
  PA -->|algum deles| PN["Painel"]
  BV -->|Configurar rendimentos| RE["/perfil/rendimentos, sem proximo passo"]
  BV -->|Fazer depois, marca gravada| PN
  PN -->|Lancamentos| IN["/inicio do Pessoal"]
  IN -->|pilula Pessoal, Criar organizador, Nome, Criar| IS["/inicio do organizador novo, sem oferecer convite"]
  IS -->|aba Membros, Convidar alguem, Email, Enviar convite| ME["Membros: convite pendente"]
  ME -.->|a outra pessoa aceita, sem aviso| DV["aba Divisao passa a existir"]
  DV -->|renda e consentimento de cada membro| DC["Divisao calculada"]
```

<!-- Text fallback: apresentação -> criar conta (email, senha, nome, aceite) -> confira seu email -> /auth/confirmar ativa a conta e cria o Pessoal -> /painel; ou entrar com Google -> antes de começar -> /painel; o painel desvia para as boas-vindas quando não há renda, patrimônio nem "Fazer depois"; das boas-vindas, Rendimentos (sem próximo passo) ou Painel; do Painel, Lançamentos -> pílula "Pessoal" -> Criar organizador -> Início do organizador novo, sem oferecer convite -> aba Membros -> Convidar alguém -> convite pendente; quando a outra pessoa aceita, a aba Divisão aparece, e ela só calcula com a renda e o consentimento de cada membro. -->

Texto alternativo: o cadastro por email leva o aceite no formulário, e a confirmação ativa a conta (`src/app/auth/confirmar/confirm.ts`), publicando `AccountActivated`, com que o Organizers cria o "Pessoal". O primeiro acesso com Google passa por "Antes de começar" (`src/proxy.ts` L202 a L204). Os dois caminhos chegam ao Painel, que desvia para `/boas-vindas` pela regra `shouldShowWelcome` (`src/app/(app)/painel/page.tsx` L79 a L82). A partir daí o guia acaba: "Configurar rendimentos" leva a uma tela cuja única volta é o Perfil, e "Fazer depois" leva ao Painel, que não fala de organizador compartilhado. Criar o organizador (`OrganizerSwitcher.tsx` L253 a L268) só é possível pela pílula nas telas do organizador; o sucesso faz `router.push("/inicio")` (`SwitchArea.tsx` L71 a L74) sem toast nem convite. Convidar só é possível pela aba "Membros" (`MembersScreen.tsx` L295 a L307). A aba "Divisão" só existe com dois membros ativos (`src/ui-kit/registrations/u6.ts` L17 a L30), e o cálculo espera a renda e o consentimento de cada um (`src/income-split/domain/month-split.ts` L26 a L51).

### 21. O convite, de quem convida a quem entra (intenção 261220-guided-onboarding)

```mermaid
sequenceDiagram
  participant A as Quem convida
  participant M as Membros
  participant S as Servidor e banco
  participant E as Email
  participant B as Pessoa convidada
  A->>M: Convidar alguem, digita o email
  M->>S: inviteAction, cota e hash do codigo
  S->>E: depois do commit, link /convite/codigo, 7 dias
  S-->>M: convite pendente, sem o link
  E->>B: Voce recebeu um convite
  B->>S: abre o link, cookie invite_code por 1 hora
  alt sem sessao
    S-->>B: /entrar com a faixa X convidou voce para Casa
    alt entra com email e senha
      B->>S: signIn le o cookie
      S-->>B: /convite
    else cria conta por email
      B->>S: signUp, segundo email com /auth/confirmar/convite/codigo
      S-->>B: confirma, ativa e volta ao convite
    else entra com Google
      B->>S: retorno do Google nao le o cookie
      S-->>B: /painel, o convite fica para tras
    end
  else com sessao
    S-->>B: /convite
  end
  opt chegou a /convite com perfil ativo
    B->>S: app.accept_invitation, confere email e validade
    alt aceito
      S-->>B: /painel ou boas-vindas, sem dizer em que organizador entrou
    else outro email, vencido ou inexistente
      S-->>B: aviso e um botao so, Ir para o inicio
    end
  end
  Note over A,M: quem convidou so descobre abrindo Membros
```

<!-- Text fallback: quem convida digita o email em Membros; o servidor confere a cota, guarda só o hash do código e, depois do commit, manda o email com o link válido por 7 dias; a tela mostra o convite pendente sem o link. A pessoa convidada abre o link, que guarda o código num cookie de 1 hora. Sem sessão, vai para /entrar com a faixa do convite: com email e senha, volta ao convite; criando conta por email, confirma num segundo email que volta ao convite; com Google, vai para /painel e o convite fica para trás. Com sessão, vai direto a /convite. O aceite confere o email e a validade: aceito leva a /painel ou às boas-vindas, sem dizer em que organizador entrou; outro email, vencido ou inexistente mostra um aviso com um botão só. Quem convidou só descobre abrindo Membros. -->

Texto alternativo: o código do convite é um segredo que só existe no email: o banco guarda o SHA-256 (`src/organizers/domain/invite-code.ts`), e `renew` troca o código a cada reenvio, o que mata o link anterior. O cookie `invite_code` é lido só por `src/app/(auth)/actions.ts`, por `InviteBanner` e por `src/app/convite/`; o retorno do Google (`google.ts` L70) e "Antes de começar" (`BeforeYouStartScreen.tsx` L59) vão a `/painel` sem olhá-lo. `app.accept_invitation` exige um perfil ativado (`supabase/migrations/20261129205800_u3_organizers_security.sql` L206 a L211), então, para quem chega pelo Google, o aceite do convite só pode vir depois do aceite legal. A resposta `other_email` mantém o convite e o cookie, mas a tela não oferece sair e entrar com a outra conta. A prévia antes do login (`private.invitation_preview`) nunca devolve o email convidado.
