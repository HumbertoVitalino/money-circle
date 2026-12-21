## Developer Code Scan Results

Varredura focada do repositório `money-circle` no commit `5bd57e32c382439847a7020f7052611568f5af62`, para a intenção `guided-onboarding`. Pedido da pessoa, palavra por palavra: "o pessoal está passando por muitas dificuldades no fluxo inicial, convidar o parceiro criar o separador, precisamos criar um processo de onboarding para que fique simples e compreensivel da pessoa entender".

Os caminhos de linha (`arquivo:linha`) são relativos à raiz do repositório. O que está marcado como **leitura minha** é interpretação do código e dos textos, não relato de quem usou o produto.

### Scan Coverage

- **Analyzed deeply** (todos os arquivos que não são teste; os testes ao lado foram vistos só pelos nomes dos casos, salvo os citados):
  - Entrada: `src/app/(auth)/criar-conta/`, `src/app/(auth)/entrar/`, `actions.ts`, `auth-handlers.ts`, `messages.ts`, `InviteBanner.tsx`, `ResendLink.tsx`, `layout.tsx` do grupo `(auth)`.
  - Confirmação, Google e saída: `src/app/auth/confirmar/`, `src/app/auth/google/`, `src/app/auth/sair/`.
  - `src/app/antes-de-comecar/`, `src/app/boas-vindas/`, `src/app/convite/`.
  - Telas: `src/app/(app)/membros/`, `src/app/(app)/inicio/`, `src/app/(app)/divisao/`, `src/app/(app)/pendencias/page.tsx` e `PendingScreen.tsx`, `src/app/(app)/painel/page.tsx`, `blocks.tsx`, `PanelClient.tsx`, `ExpenseLines.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/organizer-actions.ts`.
  - Domínio: `src/organizers/` inteiro.
  - Componentes: `src/ui-kit/OrganizerSwitcher/`, `src/ui-kit/OrganizerTabs/`, `src/ui-kit/AppShell/`.
- **Skimmed only** (lido só nas linhas que respondem às perguntas): `src/proxy.ts`; `src/app/page.tsx` e `src/app/_landing/`; `src/app/(app)/` (`messages.ts`, `organizer-handlers.ts`, `SwitchArea.tsx`, `ScreenHeader.tsx`, `balance-handlers.ts`, `painel/PanelQuickAdd.tsx`, `perfil/rendimentos/`); `src/app/_server/`; `src/account/`; `src/personal-balance/`; `src/income-split/`; `src/ui-kit/` (registro de extensões, `SplitPanel`, `PendingList`, `PersonBalanceCard`, `BottomNav`, `States`, `IncomeSourceList`, `StartingWealthForm`, `DateField`, `Sheet`, `ViewportFit`, `AmountField`); as migrações `20261129205800_u3_organizers_security.sql` e `20261207183808_u4_personal_balance.sql`; `supabase/templates/confirmation.html`; `e2e/u3/invite.spec.ts`, `e2e/u4-balance/welcome.spec.ts`, `e2e/homologacao/entrega.spec.ts`, `e2e/support/organizers.ts`; `tests/integration/u3/server.test.ts` (nomes dos casos).
- **Left out**: recuperação de senha (`src/app/(auth)/recuperar-senha/`, `src/app/auth/recuperar/`), "Gastos do mês" (`src/app/(app)/painel/gastos/`), cartões, caixinhas, VR/VA, administração e o restante do produto; dependências instaladas, saídas de build e cobertura, grafo gerado, valores de `.env*`, instalação do AI-DLC e arquivos não versionados. Nenhum teste, build ou programa do projeto foi rodado; nada foi visto em tela, só em código.

### As oito perguntas

#### 1. Caminho de uma pessoa nova, tela por tela

| # | Tela | O que pede ou diz | Obrigatório | Para onde leva |
| --- | --- | --- | --- | --- |
| 1 | `/` apresentação | "Criar conta grátis", "Entrar" (`src/app/_landing/landing-content.ts`, `LANDING_CTA`); promete dividir as contas pela renda, e cita o "organizador da casa" e o convite só em "E mais" e nas perguntas frequentes | não | `/criar-conta` ou `/entrar`; quem tem sessão vai a `/painel` (`src/app/page.tsx:55-60`) |
| 2 | `/criar-conta` | "Email", "Senha" (dica "Pelo menos 8 caracteres, com letras e números"), "Como você quer ser chamado?", caixa de aceite da política e dos termos, botão "Criar conta" (`src/app/(auth)/criar-conta/SignUpForm.tsx:110-183`). Não há botão do Google aqui | tudo | passo 3 |
| 3 | "Confira seu email" | "Enviamos um link de confirmação para o seu email", "Reenviar link", "Já tem conta? Entrar" (`SignUpForm.tsx:73-94`). Não mostra o endereço digitado, não fala da caixa de spam nem do que vem depois | abrir o email | passo 4 |
| 4 | Email de confirmação | "Falta só confirmar seu email. Toque no botão abaixo para confirmar que este email é seu. Depois é só entrar e começar a pôr o mês em ordem." (`supabase/templates/confirmation.html`) | sim | `/auth/confirmar` |
| 5 | `/auth/confirmar` | sem tela; ativa a conta, se o aceite do formulário ainda vale (`src/app/auth/confirmar/confirm.ts:63-91`), e cria o organizador "Pessoal" (`src/organizers/application/on-account-activated.ts:22-43`). Link ruim: `/entrar?link=invalido`, "Este link não vale mais." | — | `/painel` |
| 6 | `/antes-de-comecar` | "Para usar o Orçabeto, leia e aceite a política de privacidade e os termos de uso."; caixa de aceite, "Continuar", "Sair", "Não quero criar a conta" (`src/app/antes-de-comecar/BeforeYouStartScreen.tsx:86-139`). Aparece no primeiro acesso com Google e quando os textos mudam; o cadastro por email normalmente não passa por ela | o aceite | `/painel` (`BeforeYouStartScreen.tsx:59`) |
| 7 | `/boas-vindas` | "Que bom ter você aqui!" / "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto." (`src/app/boas-vindas/WelcomeScreen.tsx:20-22`) | não | "Configurar rendimentos" vai a `/perfil/rendimentos`; "Fazer depois" grava a marca e vai a `/painel` (`WelcomeScreen.tsx:65-82`) |
| 8a | `/perfil/rendimentos` | "Como você recebe" vazio: "Nada por aqui ainda. Que tal adicionar o que entra todo mês? Pode ser um salário, por exemplo.", botão "Adicionar fonte" (nome, valor, mês de início); depois "Entradas do mês" e "Patrimônio" ("Quanto você tem hoje", "Informar") | nada | fica na mesma tela; a volta é "Perfil", sem próximo passo (`src/app/(app)/perfil/rendimentos/IncomeSourcesScreen.tsx:170-195`) |
| 8b | `/painel` | cartão do saldo: "Informe seus rendimentos e seu patrimônio para ver o saldo do mês" e "Começar", que volta às boas-vindas (`src/ui-kit/PersonBalanceCard/PersonBalanceCard.tsx:65`, `:185-197`); blocos vazios | nada | — |

- **Com Google**: só em `/entrar` ("Entrar com Google", `src/app/(auth)/entrar/SignInForm.tsx:127`, `:148-156`); quem toca em "Criar conta" na apresentação não vê essa opção. O retorno vai sempre a `/painel` (`src/app/auth/google/google.ts:70`) e o `proxy` desvia para `/antes-de-comecar` enquanto falta o aceite (`src/proxy.ts:202-204`).
- **Regra das boas-vindas**: aparecem em `/painel` sem `?mes=` quando não há fonte de renda, nem patrimônio, nem "Fazer depois" (`src/app/(app)/painel/page.tsx:79-82`; `src/personal-balance/domain/welcome.ts:14-16`).
- **Depois da apresentação, em nenhum passo** o produto fala de organizador compartilhado, convite ou Divisão.

#### 2. Como se cria um organizador compartilhado

- **Uma única entrada**: "Criar organizador", no fim da lista que abre ao tocar na pílula com o nome do organizador atual ("Pessoal") (`src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.tsx:253-268`). A pílula só existe nas telas do organizador (`/inicio`, `/resumo`, `/divisao`, `/membros`), abaixo do título (`src/app/(app)/ScreenHeader.tsx:78-87`). Painel, Perfil, Boas-vindas e Pendências não têm entrada.
- **Dica**: "Crie um organizador para organizar o dinheiro com outras pessoas." (`OrganizerSwitcher.tsx:236-243`), visível só depois de abrir a lista.
- **Toques a partir do Painel**: "Lançamentos" na barra, a pílula "Pessoal", "Criar organizador", digitar o "Nome" (único campo, 1 a 60 caracteres), "Criar". São **4 toques e 1 campo**.
- **Depois**: vai para a Início do organizador novo (`src/app/(app)/SwitchArea.tsx:71-74`), sem aviso de sucesso e **sem oferecer o convite**. A lista vazia é a mesma do Pessoal. No servidor: `src/organizers/application/manage-organizers.ts:19-30` e `app.create_shared_organizer` (`supabase/migrations/20261129205800_u3_organizers_security.sql:132-160`); o novo vira o organizador atual.

#### 3. Como se convida a outra pessoa

- **Uma única entrada**: aba "Membros", que só existe num organizador compartilhado (`src/ui-kit/registrations/u3.ts:5-13`), e o botão "Convidar alguém" no pé da tela, depois das listas (`src/app/(app)/membros/MembersScreen.tsx:295-307`). Abre a folha "Convidar alguém" com o campo "Email" e "Enviar convite" (`src/app/(app)/membros/InviteDialog.tsx:61-111`). Somando à pergunta 2: **7 toques e 2 campos** do Painel ao convite enviado.
- **O que a folha não diz**: o que a outra pessoa vai receber, que o convite vale 7 dias e que ela precisa entrar com aquele mesmo email.
- **Canal**: só email. O link nunca volta para quem convida (`src/app/(app)/organizer-handlers.ts:84-90`); o banco guarda só o hash do código (`src/organizers/domain/invite-code.ts:15-17`), então ele não pode ser mostrado depois, e reenviar cria um código novo e mata o link anterior (`src/organizers/application/invitations.ts:79-103`). Não há "copiar link", WhatsApp nem código curto.
- **Email**: assunto "[X] convidou você para [organizador] no Orçabeto"; "Você recebeu um convite"; "[X] chamou você para organizar as contas de [organizador] junto no Orçabeto."; "Aceitar convite"; "Se você não esperava este email, pode ignorar. O convite vale por 7 dias." (`src/organizers/infrastructure/invitation-mailer.ts:114-153`). Não explica o que é o Orçabeto, nem que é preciso criar conta, nem com qual email.
- **Limites**: 10 convites por pessoa em 24 h, 1 por convite a cada 10 minutos, 100 por dia no produto inteiro (`20261129205800_u3_organizers_security.sql:488-531`). Qualquer membro ativo convida (`src/organizers/domain/membership.ts:26-30`); o Pessoal não aceita convite.
- **Mensagens** (`src/app/(app)/messages.ts:404-438`): "Informe um email válido"; "[email] já participa deste organizador"; "Você enviou muitos convites hoje. Tente de novo amanhã."; "Espere alguns minutos para reenviar."; "O convite foi criado, mas o email não foi enviado. Tente reenviar."; sucesso "Convite enviado para [email]".
- **Enquanto espera**: só na aba Membros: "Só você organiza este espaço.", "Convites pendentes" com o email e "convite enviado em dd/mm, expira em dd/mm", "Reenviar" e "Cancelar" (`MembersScreen.tsx:251-293`). Nada no Painel, na Início nem em Pendências. O convite vencido **some sem aviso** ao abrir Membros (`src/organizers/application/members.ts:49`), e ninguém é avisado quando a outra pessoa aceita.

#### 4. O caminho de quem é convidado

- **Sem sessão**: o link guarda o código no cookie `invite_code` (1 hora, `src/app/convite/invite-cookie.ts:7-15`) e leva a **`/entrar`** (`src/app/convite/page.tsx:31`), não a "Criar conta". A única explicação é a faixa "[X] convidou você para [organizador]" (`src/app/(auth)/InviteBanner.tsx:9-34`). Quem não tem conta precisa achar "Ainda não tem conta? Criar conta". O formulário não traz o email convidado nem avisa que precisa ser o mesmo.
- **Sem conta, por email**: abrir o convite, "Criar conta", 3 campos e o aceite, "Criar conta", abrir um **segundo email** e confirmar; depois "Abrindo o convite…" (`src/app/convite/AcceptInvitation.tsx:29-35`), `/painel`, desvio para `/boas-vindas`, "Fazer depois", `/painel`, "Lançamentos". São **7 toques, 3 campos e 2 emails** até ver o organizador da casa. A confirmação pode ser aberta em outro aparelho: o código vai no próprio link (`src/app/auth/confirmar/convite/[codigo]/route.ts`).
- **Com conta**: entra por email e senha, `/convite` aceita sozinho (`src/app/(auth)/actions.ts:72`), `/painel`.
- **Com Google, o convite se perde**: o retorno vai a `/painel` sem olhar o cookie (`src/app/auth/google/google.ts:70`), e "Antes de começar" também (`BeforeYouStartScreen.tsx:59`). Só `(auth)/actions.ts`, `InviteBanner` e `convite/` leem o cookie. Ela entra, não vê o organizador e nada diz por quê; para aceitar, precisa abrir o link do email de novo. Nenhum teste cobre esse caso. Achado por leitura de código, não reproduzido.
- **Com outro email**: "Este convite foi enviado para [email]" e um botão só, "Ir para o início", que leva ao Painel (`src/app/convite/InvitationNotice.tsx:38-46`). Não oferece sair e entrar com a outra conta.
- **Vencido**: "Este convite expirou. Peça um novo para quem convidou você."; inexistente, cancelado ou trocado por um reenvio: "Este convite não vale mais. Peça um novo para quem convidou você.".
- **Depois de aceitar**: nenhuma tela diz "você entrou em [organizador]", nem explica o que é compartilhado, quem vê o quê ou como a conta é dividida. O organizador novo já fica como atual (`last_used_at` em `app.accept_invitation`, `20261129205800_u3_organizers_security.sql:231-234`), então "Lançamentos" abre nele.

#### 5. Telas vazias, dicas e estado de primeiro uso

| Tela | O que diz vazia | Fala de convidar ou dividir? |
| --- | --- | --- |
| Painel | saldo com "Começar"; "Investimentos" e "VR/VA" convidam a criar ("Criar caixinha", "Cadastrar benefício"); "Nenhum gasto em [mês]" | não; caixinhas e VR/VA têm convite para começar, o organizador compartilhado não (`src/app/(app)/painel/blocks.tsx`) |
| Início | "Nada por aqui ainda." / "Que tal registrar o primeiro gasto?" / "Registrar gasto" (`src/app/(app)/inicio/TransactionList.tsx:49-66`) | não, nem num organizador compartilhado recém-criado |
| Divisão | a aba só existe com 2 membros ativos (`src/ui-kit/registrations/u6.ts:17-30`); antes, `/divisao` devolve para `/inicio` (`src/app/(app)/divisao/page.tsx:38`) | nada explica por que ela não está lá |
| Membros | "Só você organiza este espaço." | só o botão no pé da tela |
| Pendências | "Nada esperando por você. O que precisar da sua resposta aparece aqui." (`src/ui-kit/PendingList/PendingList.tsx:87-88`) | não; convite de organizador pendente não conta |

- **Estado gravado**: só a coluna `app.user_profile.welcome_deferred_at`, escrita uma vez por `app.defer_my_welcome` e impedida de mudar por gatilho (`supabase/migrations/20261207183808_u4_personal_balance.sql:41`, `:95-114`, `:159-181`). É a marca de "Fazer depois", não de passos feitos. Cookies: `invite_code` (1 h) e `session_meta`.
- **Não existe marca de "primeiros passos concluídos".** Dá para derivar quase tudo do que já existe: tem fonte de renda, tem patrimônio, tem organizador `shared`, quantos membros ativos (`OrganizersPortV1.listMyOrganizers`, `src/organizers/contracts/organizers-port.v1.ts:14-19`), consentimento na Divisão, primeiro gasto. **O convite pendente não está na porta**: só o repositório de convites (`listPending`) e `loadMembers` o leem.

#### 6. Onde a renda é pedida e o que a Divisão mostra

- A renda é informada só em Perfil > Rendimentos. Chega-se lá pelas boas-vindas, pelo cartão do saldo, por Pendências ("Informar renda") e pela Divisão.
- A Divisão calcula só quando **cada** membro tem fonte de renda no mês **e** deu o consentimento naquele organizador (`src/income-split/domain/month-split.ts:26-51`). São dois atos em telas diferentes, por pessoa.
- Enquanto falta algo: "Falta a renda de X em dezembro e o consentimento de Y.", "Os gastos continuam sendo registrados.", e por pessoa "falta a renda" ou "falta o consentimento" (`src/ui-kit/SplitPanel/SplitPanel.tsx:37-40`, `:139-148`); o cartão "Sua renda no perfil em [mês]" mostra R$ 0,00 (`src/app/(app)/divisao/SplitScreen.tsx:146-200`).
- O consentimento diz: "Para dividir os gastos da [organizador] pela renda, a Divisão usa a renda que você informa no seu perfil. Você escolhe se os outros membros veem o valor ou só a proporção." (`src/income-split/domain/income.ts:31-37`).
- Pendências avisa a própria pessoa ("Casa: falta a sua renda em novembro e dezembro", `PendingList.tsx:111-122`), mas ninguém consegue lembrar a outra pelo produto.

#### 7. Nomes usados

- O nome na tela é **"organizador"**. **"Separador" não aparece em lugar nenhum** de `src/`, `supabase/templates/`, `docs/` nem `design-system/` (busca de 2026-12-20). Pelo contexto ("convidar o parceiro, criar o separador"), a pessoa fala do organizador compartilhado; isso é inferência e **precisa ser confirmado com ela**. Que quem pediu use outra palavra é, em si, um sinal sobre o nome (leitura minha).
- Incoerências:
  - "organizador" e "espaço" para a mesma coisa: "Só você organiza este espaço." (`messages.ts:451`), "Não foi possível preparar seu espaço." (`src/app/(app)/inicio/SpaceNotReady.tsx`);
  - "Pessoal" é um organizador, mas nunca é explicado;
  - a mesma tela é "Lançamentos" na barra e no título e "Início" no título da aba do navegador (`src/app/(app)/inicio/page.tsx:24`), e "Ir para o início" leva ao Painel (`InvitationNotice.tsx:41-45`);
  - "Membros", "Convidar alguém", "participa deste organizador"; o email fala em "contas de [organizador]";
  - "Dona" para qualquer pessoa que criou, e textos no feminino ("Só a dona do organizador pode fazer isso.");
  - "renda", "Rendimentos", "Como você recebe" e "Entradas do mês" para assuntos vizinhos;
  - "Divisão" (aba), "Divisão das despesas" (título) e a marca "Dividida" (lançamento).

#### 8. Atritos, restrições e testes

**Atritos (leitura minha, a partir do código e dos textos; não são testemunho de usuários):**

1. As boas-vindas só falam de renda e patrimônio; quem veio para dividir a casa não encontra o assunto.
2. Criar o organizador está escondido atrás de uma pílula que parece um rótulo ("Pessoal"), em outra tela que não a primeira.
3. Criar e convidar são dois fluxos separados, e o primeiro não leva ao segundo.
4. A Divisão, que é a promessa da apresentação, é invisível até a outra pessoa aceitar, e nada diz isso.
5. O convite depende de um email que pode cair no spam, sem outro canal, num produto usado no celular por casais.
6. Quem é convidado cai em "Entrar" sem ter conta, passa por dois emails e termina numa tela que fala de renda, sem confirmar que entrou.
7. Entrar com Google durante um convite perde o convite.
8. Quem convidou não sabe se o convite foi aceito ou venceu sem abrir Membros.
9. Configurar a renda não devolve a pessoa ao caminho: Rendimentos termina em "Perfil".
10. Depois de "Fazer depois", o texto "Você pode configurar depois pelo Perfil." existe (`messages.ts:102`) mas nenhuma tela o usa.

**Restrições para um onboarding:**

- O aceite legal vem antes de tudo: toda rota nova precisa entrar em `PROTECTED_PREFIXES` (`src/proxy.ts:47-64`), como `/boas-vindas`. `/convite` fica fora de propósito. `app.accept_invitation` recusa quem ainda não tem perfil ativo (`20261129205800_u3_organizers_security.sql:206-211`), então, no primeiro acesso com Google, o aceite do convite só pode vir **depois** de "Antes de começar".
- Dados só pelo servidor, por `withPersonTransaction` ou `withServerCall`; toda tabela nova com Row Level Security; criar, aceitar e prévia de convite só pelas funções restritas. Um módulo lê o outro só pela porta: mostrar "convite pendente" fora de Membros pede estender `OrganizersPortV1`.
- O email convidado nunca aparece antes do login: `private.invitation_preview` devolve só o estado, o organizador e quem convidou (`:550-582`). Preencher o email no cadastro muda essa decisão de privacidade.
- O código do convite é segredo: só o hash no banco, nunca em log nem em endereço de tela. Um "copiar link" teria de mostrá-lo uma única vez, no envio.
- `welcome_deferred_at` não volta a vazio. Mudar a regra das boas-vindas precisa decidir o que fazer com quem já a tem.
- Migração só para a frente e compatível com a publicação anterior; dublês de `src/testing/in-memory.ts` e harness de organizadores acompanham qualquer mudança de SQL.
- Mudança nos endereços do Auth passa por `scripts/check-auth-config.mjs` e `scripts/apply-auth-config.mjs`; um cookie novo entra em `COOKIE_CATALOG` (`src/account/domain/cookie-consent.ts:31`) e na política.
- Um só botão de destaque por tela e tom da marca (261214); o nome da gata nunca é escrito.

**Testes que fixam o fluxo de hoje:** ver `### Test Coverage`.

### Packages Found

| Pacote | Versão (`package.json`) | Papel neste fluxo |
| --- | --- | --- |
| `next` | `^16.4.6` | rotas, `proxy`, Server Actions |
| `react` | `^19.3.1` | telas |
| `@supabase/supabase-js`, `@supabase/ssr` | `^2.119.2`, `^0.12.7` | cadastro, confirmação, Google |
| `drizzle-orm` | `^0.45.4` | repositórios |
| `nodemailer` | `^10.6.1` | email do convite |
| `radix-ui` | `^1.8.1` | lista do organizador e folhas |
| `zod` | `^4.6.7` | validação das ações |

Um pacote só (`money-circle`, versão 0.1.0); não é monorepo.

### Build System

npm com `package-lock.json`; `npm run verify` roda tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura. Nada mudou aqui em relação à base.

### APIs Discovered

| Superfície | Onde | Uso |
| --- | --- | --- |
| Server Actions `signUp`, `signIn`, `resendConfirmation` | `src/app/(auth)/actions.ts` | cadastro e entrada; leem o convite |
| `GET /auth/confirmar`, `GET /auth/confirmar/convite/[codigo]` | `src/app/auth/confirmar/` | confirmação do email |
| `POST /auth/google`, `GET /auth/google/retorno` | `src/app/auth/google/` | entrada com Google; não lê o convite |
| `GET /convite/[codigo]`, página `/convite`, `acceptInvitationAction` | `src/app/convite/` | abrir e aceitar |
| `acceptPolicyAction` e recusa | `src/app/antes-de-comecar/actions.ts` | aceite legal e ativação |
| `deferWelcomeAction` | `src/app/(app)/balance-actions.ts` | "Fazer depois" |
| criar, trocar, convidar, reenviar, cancelar, remover, sair, apagar | `src/app/(app)/organizer-actions.ts` | organizador e convites |
| `OrganizersPortV1`, `AccountPortV1` | `src/organizers/contracts/`, `src/account/contracts/` | leitura entre módulos |
| `app.create_shared_organizer`, `app.accept_invitation`, `app.is_member_email`, `private.take_invite_quota`, `private.invitation_preview`, `app.defer_my_welcome` | `supabase/migrations/` | caminhos restritos |

### Frameworks & Libraries

Next.js com App Router e `src/proxy.ts`; módulos de domínio com portas; Supabase Auth e Postgres com RLS; Tailwind com os componentes do UiKit. Sem biblioteca de tour ou de passos guiados.

### Test Coverage

| Tipo | Arquivos que fixam o fluxo |
| --- | --- |
| Componentes | `src/app/boas-vindas/WelcomeScreen.test.tsx` (título, texto, destinos, um só destaque), `src/app/antes-de-comecar/BeforeYouStartScreen.test.tsx`, `src/app/(auth)/criar-conta/SignUpForm.test.tsx`, `src/app/(auth)/entrar/SignInForm.test.tsx`, `src/app/convite/AcceptInvitation.test.tsx` (aceite leva a `/painel`), `src/app/(app)/membros/MembersScreen.test.tsx`, `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.test.tsx`, `src/app/(app)/painel/empty-blocks.test.tsx`, `src/ui-kit/PersonBalanceCard/PersonBalanceCard.test.tsx` |
| Unidade | `src/personal-balance/domain/welcome.test.ts`, `src/app/auth/google/google.test.ts`, `src/proxy.test.ts`, `src/organizers/application/*.test.ts`, `src/organizers/infrastructure/invitation-mailer.test.ts` (texto do email) |
| Integração | `tests/integration/u3/server.test.ts`, `tests/integration/u3/mail.test.ts`, `tests/integration/u4-balance/welcome.test.ts` e `privileges.test.ts` |
| Ponta a ponta | `e2e/u3/invite.spec.ts` (convidado cai em `/entrar`, faixa, segundo email, depois `/boas-vindas`: L43-L74), `e2e/u4-balance/welcome.spec.ts` (textos exatos e "Fazer depois" uma vez só), `e2e/u7/signup-acceptance.spec.ts`, `e2e/u7/before-you-start.spec.ts` |
| Apoio usado por muitos specs | `e2e/support/organizers.ts`: `SIGNED_IN_LANDING` aceita só `/painel` ou `/boas-vindas` (L68), `createOrganizer` (L94), `openMembers` (L102), `invite` (L108), `acceptInNewContext` (L116) |
| Homologação | `e2e/homologacao/entrega.spec.ts`: a conta fixa precisa cair em `/painel` ao entrar (L22-L27); uma tela nova no caminho dela bloqueia a promoção |

Sem teste: entrar com Google com convite aberto; convite aceito por quem ainda não aceitou os textos legais; qualquer passo depois de criar o organizador.

### Code Quality Indicators

- Fluxo bem separado: ações finas, handlers testados, regras puras em `domain/`, textos concentrados em `messages.ts`.
- Segurança do convite sólida: hash no banco, código fora de endereço e de log, cotas atômicas, aceite com trava de linha.
- Sem TODO, `eslint-disable` ou `@ts-ignore` nos arquivos lidos.

### Technical Debt Signals

1. Convite perdido no login com Google e depois de "Antes de começar" (`google.ts:70`, `BeforeYouStartScreen.tsx:59`).
2. Regra "para onde ir depois de entrar" espalhada em seis lugares: `(auth)/actions.ts`, `google.ts`, `confirm.ts`, `BeforeYouStartScreen`, `AcceptInvitation` e `painel/page.tsx`.
3. Convite pendente fora da `OrganizersPortV1`; vencimento apagado em silêncio na leitura de Membros.
4. Textos sem uso: `BALANCE_TOASTS.welcomeDeferred` (`messages.ts:102`).
5. Vocabulário incoerente (pergunta 7).

## Handoff Summary

- **Intent-relevant finding**: o produto tem as peças (criar organizador, convidar, dividir, informar renda), mas nenhuma tela as liga. As boas-vindas só falam de renda; o organizador compartilhado tem uma única entrada escondida (4 toques e 1 campo), o convite outra (mais 3 toques e 1 campo), só por email, e quem é convidado passa por dois emails e termina sem confirmação de que entrou. Não existe estado de "primeiros passos", mas quase todos os passos podem ser derivados dos dados atuais; falta só expor o convite pendente na porta de Organizers.
- **Risks / follow-up**:
  - confirmar com a pessoa que "separador" é o organizador compartilhado e onde exatamente as pessoas travaram (não há relato detalhado, e o funil do produto guarda só contagens);
  - decidir se o onboarding vale também para quem já tem conta, por causa de `welcome_deferred_at` e da conta fixa de homologação;
  - tratar o convite perdido com Google junto com o onboarding, porque ele derruba o passo mais importante; reproduzir antes, já que foi achado só por leitura;
  - um link para compartilhar por outro canal muda a exposição do código do convite e pede decisão de segurança; o convite continua preso ao email convidado em `app.accept_invitation`;
  - mudar a tela de chegada afeta `SIGNED_IN_LANDING` e, com ele, boa parte dos specs ponta a ponta.
