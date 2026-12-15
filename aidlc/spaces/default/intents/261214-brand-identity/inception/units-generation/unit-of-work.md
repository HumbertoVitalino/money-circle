# Unidades de trabalho: identidade visual Aconchego

Fontes:
- os requisitos (`inception/requirements-analysis/requirements.md`, FR1 a FR13 e NFR1 a NFR9);
- os mockups aprovados (`inception/refined-mockups/`: `mockups.md` com os grupos G1 a G10, `interaction-spec.md`, `design-system-mapping.md`, `accessibility-checklist.md`);
- as respostas em `units-generation-questions.md` (Q1 A, Q2 B) e o plano aprovado;
- as regras do time (fatia fina primeiro, uma branch por fatia a partir de `develop`).

A etapa de desenho de domínio não rodou nesta intenção. Ela é uma mudança da camada visual, sem componente de domínio novo, e por isso as unidades se apoiam no mapa da camada visual (`aidlc/spaces/default/codekb/money-circle/`).

## Tabela das unidades

| Unit ID | Directory | Tipo (`kind`) | Publicação | Tamanho |
|---|---|---|---|---|
| U1 | `u1-brand-foundation` | ui | dentro do app (Next.js), publicada em homologação como fatia fina | L |
| U2 | `u2-landing` | ui | dentro do app | M |
| U3 | `u3-shared-components` | ui | dentro do app | M |
| U4 | `u4-app-screens` | ui | dentro do app | L |
| U5 | `u5-emails-kit-guide` | ui | convite dentro do app; modelos do Auth por `scripts/apply-auth-config.mjs` em cada ambiente; kit e guia no repositório | S |

Todas as unidades são publicadas juntas, porque o app é um só: Vercel `gru1` e Supabase `sa-east-1`. Nenhuma unidade cria tabela nem migração.

## U1. Base da marca e botão de tema (fatia fina)

**O que entrega:**
- **Tokens:** primitivas e tokens semânticos dos dois temas, conforme `design-system-mapping.md` (FR1.1 a FR1.4). Nenhuma cor antiga fica (FR1.3).
- **Troca dos usos antigos em todo o `src/`:** como os tokens antigos deixam de existir, quem os usa muda aqui, sem mudar a composição da tela:
  - `--gold*` vira `--accent*` (inclusive na apresentação e no simulador), a variante `cta` do `Button` vira `accent` e a variante `gold` sai;
  - os 15 fundos `bg-black/40` viram `--overlay`;
  - as outras cores fixas (celular da apresentação, `layout.tsx`, imagem de compartilhamento, email de convite) passam a vir dos tokens ou do arquivo de cores da marca (FR1.4).
- **Escala nomeada:** texto, espaço, cantos e movimento (FR1.5).
- **Fontes:** Shantell Sans e Atkinson Hyperlegible Next por `next/font`, só alfabeto latino. Fraunces e Inter saem. O orçamento de bytes é medido no build (FR2.1 a FR2.3, NFR3).
- **`BrandMascot`:** as seis poses saem de um arquivo-fonte único (FR3.1, FR3.4).
- **`Icon`:** o conjunto próprio de 28 ícones é desenhado inteiro aqui e substitui o `lucide-react` na barra inferior, nas categorias e no Painel. As outras telas trocam na U4, que retira o pacote (Q3 C dos mockups refinados).
- **`BrandLockup` novo:** com ele vêm também `icon.svg`, o ícone da tela inicial, `opengraph-image.tsx` e o `themeColor`, que segue o tema escolhido (FR3.1, FR4.5, FR11.1, para a imagem de compartilhamento).
- **`ThemeToggle`:** em todos os lugares da tabela de `interaction-spec.md`, menos no "não encontrado", que nasce na U3. O `AppShell` ganha o espaço do topo para ele. O `ThemeSelector` do Perfil fica em sincronia com ele, sem piscar o tema na primeira pintura (FR4.1 a FR4.6, NFR9).
- **Painel inteiro redesenhado (G4, Q2 B):**
  - topo com assinatura, botão de tema e Perfil;
  - mês;
  - card de destaque com sobra, entradas e saídas;
  - blocos;
  - gráficos com as cores novas;
  - (+) em damasco;
  - barra inferior com os ícones próprios.

  Os componentes que o Painel usa saem já no desenho novo: `PersonBalanceCard`, `CategoryBars`, `MyShareList`, `MonthNav`, `BottomNav`, `PanelQuickAdd` (o botão), `CardList`, `BlockErrorBoundary`, o card de bloco e o esqueleto. As folhas que o Painel abre, como a do registro rápido, ficam para a U4.
- **Verificações no CI:**
  - um teste que falha se o nome da gatinha aparecer em `src/`, `public/`, `supabase/templates/` ou `docs/marca/`, inclusive em nomes de arquivo (FR3.2);
  - um teste de varredura de cor fixa fora dos tokens (FR1.4);
  - a tabela de contraste nova no `tokens.test.ts` (NFR1);
  - a proibição das cores antigas.

**Limites:**
- As outras telas ganham só as cores e as fontes novas, por herança dos tokens, e mantêm a composição de hoje até a U4.
- A apresentação também herda só as cores até a U2. Os testes que conferiam classes de cor antigas são atualizados aqui (NFR6).

**Notas:**
- Pelas regras do time, esta é a fatia fina: entra em `develop` num pull request próprio, é publicada e conferida em homologação, e só então seguem as outras unidades.
- A varredura de cor fixa precisa aceitar o arquivo de cores da marca, de onde também leem o `global-error` (U3) e a imagem de compartilhamento.

## U2. Apresentação

**O que entrega:**
- A página `/` no desenho de `mockups.md`, no celular e no computador a partir de 1024 px (FR5.1, FR5.2, FR5.4):
  - cabeçalho com o botão de tema;
  - primeiro bloco com a gatinha deitadinha;
  - faixa da divisão justa com o simulador;
  - recursos com ícones próprios;
  - perguntas frequentes e rodapé.
- Os compromissos publicados ficam (FR5.5), e o "Criar conta grátis" é corrigido (FR5.6).
- As capturas de `src/app/_landing/screens/` são refeitas com o app novo (FR5.3).
- Os textos de `landing-content.ts` passam para o tom novo (FR13.1).

**Limites:** não muda as rotas dos botões nem os textos legais. O Lighthouse da apresentação continua com nota mínima de 0,9 (NFR3).

**Notas:** das quatro capturas (Painel, registro rápido, divisão e fatura), só a do Painel já sai no desenho final. As outras três saem com as cores e fontes novas e a composição de hoje. A U4 roda `npm run shots:landing` de novo quando terminar as telas, e assim a U2 termina sem pendência.

## U3. Componentes comuns e páginas de erro

**O que entrega:**
- **`Sheet`:** a folha comum, com alça, título, fechar, ação embaixo e camadas calculadas, e as animações de entrada e saída (FR6.5, FR9.1).
- **`States`:** `EmptyState` com a gatinha cochilando e o texto no tom novo; `ErrorState`; `LoadingRows` sem pulsar no movimento reduzido (FR7.1, FR7.2).
- **`Toast`:** com entrada e saída.
- **Componentes no desenho novo:** `Button` (em pílula, com `primary` de contorno), `TextField`, `AmountField`, `OrganizerTabs`, `TransactionRow`, `ConfirmDialog`, `CookieNotice`, `LegalDocumentDialog`.
- **"Não encontrado":** `not-found.tsx`, com status 404, sem dizer se a rota existe e com as duas voltas, para o Painel com sessão e para a apresentação sem sessão (FR8.1). Tem o botão de tema no canto superior direito (FR4.3).
- **Erro geral:** `global-error.tsx`, com o tema do aparelho e as cores do arquivo de cores da marca. Os `error.tsx` por rota passam a usar o `ErrorState` novo (FR8.2).
- **Movimento:** os cards assentam ao abrir, há o toque nos botões e a troca de tema tem transição. Tudo é desligado no movimento reduzido, com e2e dos dois casos (FR9.1, FR9.2, NFR4).

**Limites:**
- Não troca as telas que usam esses componentes; isso é da U4.
- Os componentes mudam de aparência sem mudar contrato. Uma tela antiga que os usa continua funcionando.

## U4. Telas do app

**O que entrega:** a composição nova em todas as telas dos grupos G3, G5, G6, G7 e G8 de `mockups.md` (FR6.1 a FR6.4, FR7, FR13.2):
- **G3:** `/entrar`, `/criar-conta`, `/recuperar-senha`, `/nova-senha`, `/auth/recuperar`, `/convite`, `/antes-de-comecar`, `/boas-vindas` (com a gatinha brincando), `/termos-de-uso` e `/politica-de-privacidade`.
- **G5:** `/inicio` (abas Lançamentos, Resumo e Divisão, com `/resumo` e `/divisao`), `/painel/gastos`, `/pendencias`, `/membros` e `/lancamentos/[id]`.
- **G6:** `/cartoes` e `/cartoes/[cardId]/fatura`.
- **G7:** `/perfil` e as subpáginas (rendimentos, categorias, recorrentes, privacidade), `/investimentos` e `/vr-va`. `/perfil/cartoes` só redireciona e não tem tela.
- **G8:** as 13 folhas com campos passam para a `Sheet`, e as confirmações e o diálogo de texto legal ganham o desenho novo.
- **Estados por rota:** o vazio, o carregando e o erro de cada rota acima.
- **Componentes dessas telas:** `BalanceCard`, `MonthlyBars` (barras cheias), `SplitPanel`, `InvoiceSummary`, `InvoiceItems`, `PendingList`, `IncomeSourceList`, `OrganizerSwitcher` e `PolicyAcceptance`.
- **Textos:** as boas-vindas e a frase de cada lista vazia no tom novo (FR13.1).
- **Ícones:** as telas que ainda usam o `lucide-react` passam para o `Icon`, e o pacote sai do projeto.
- **Capturas da apresentação:** `npm run shots:landing` roda de novo no fim, com as telas prontas (FR5.3).

**Limites:**
- Nada muda no que as telas fazem: dados, regras, rotas e mensagens de validação ficam (FR6.4).
- `/admin` só herda tokens e fontes.
- O Painel é da U1.

**Notas:**
- É a maior unidade. Na construção, ela pode ser entregue por grupo (G3, G5, G6, G7, G8) dentro da mesma branch da fatia, cada grupo com os seus testes passando.
- Os testes de ponta a ponta existentes continuam verdes; só os seletores podem mudar.

## U5. Emails, kit e guia da marca

**O que entrega:**
- **Emails:** o convite e os modelos de `supabase/templates/` com fundo areia, card papel, botão damasco, logotipo em PNG de 2× servido pelo próprio site e o tom novo (FR10.1, FR10.2). O convite é publicado com o app. Os modelos do Auth chegam a cada ambiente por `scripts/apply-auth-config.mjs`.
- **Kit:** avatar de 1080 × 1080 e capa de 1500 × 500 em `docs/marca/kit/` (FR11.1).
- **Guia da marca:** `docs/marca/` com conceito, tom de voz (com fazer e não fazer), paleta e tokens dos dois temas, tipografia, a gatinha e as poses com a regra de não escrever o nome, ícones e movimento (FR12.1, FR13.1).
- **`design-system/`:** a pasta antiga é retirada ou marcada como obsoleta e aponta para `docs/marca/` (FR12.2).

**Limites:** o guia descreve o que as outras unidades entregam. Ele não define cores nem regras novas.

**Notas:**
- **Envio dos modelos do Auth:** o `design-system-mapping.md` previa `supabase config push` pelo fluxo de entrega. O projeto já tem outro caminho, o `scripts/apply-auth-config.mjs`, que é o da regra do time, e o `deliver.yml` hoje só confere a configuração do Auth. A U5 usa o script que existe. Ele precisa das variáveis `AUTH_SMTP_*`, que não estão no GitHub, então é um passo manual por ambiente, listado no plano da U5.
- A varredura do nome da gatinha (U1) já cobre `docs/marca/` e `supabase/templates/`.
- A conferência mínima dos emails é a renderização no Gmail web e no Gmail do celular, nos temas claro e escuro do cliente.
