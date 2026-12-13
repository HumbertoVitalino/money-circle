# Ambientes

Passo a passo dos três ambientes da aplicação: local, homologação e produção. Cada ambiente tem o seu banco, a sua autenticação e as suas variáveis; nenhum reaproveita a credencial de outro.

| Ambiente    | Aplicação                                        | Banco e autenticação                                           | Branch    |
| ----------- | ------------------------------------------------ | -------------------------------------------------------------- | --------- |
| Local       | `next dev` ou `next start` na sua máquina        | Supabase local no Docker, com o capturador de emails (Mailpit) | qualquer  |
| Homologação | Vercel (publicação de prévia), funções em `gru1` | Projeto Supabase de homologação em `sa-east-1`                 | `develop` |
| Produção    | Vercel (produção), funções em `gru1`             | Projeto Supabase de produção em `sa-east-1`                    | `main`    |

## 1. Ambiente local

Pré-requisitos: Node.js 24, npm 11 e o Docker ligado.

1. `npm ci`
2. `npm run db:start` — sobe o Supabase local, aplica as migrações e cria o `.env.local` (ignorado pelo git) a partir de `npx supabase status`, com uma senha aleatória para o papel `app_server` e um segredo aleatório para o limitador. Ele também aplica essa senha no banco local.
3. `npx playwright install chromium` (uma vez por máquina).
4. `npm run dev` e abra `http://localhost:3000`.

- **Emails locais:** abra o capturador em `http://127.0.0.1:54324` para ler o link de confirmação.
- **Do zero:** `npm run db:reset` reaplica as migrações e a senha do `app_server`.
- **Verificação completa:** `npm run verify` (tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura de 80% das linhas).

## 2. Projetos Supabase (homologação e produção)

Para cada ambiente, no painel do Supabase:

> **Atalho para o Auth:** `scripts/apply-auth-config.mjs` aplica pela API de gerenciamento os passos 2 a 6 desta seção e os passos 1 a 5 da seção 7 (o SMTP e o Google só quando as variáveis `AUTH_SMTP_*` e `GOOGLE_CLIENT_*` estiverem definidas) e termina com a mesma conferência do `deliver.yml`. Pode ser rodado de novo a qualquer momento, por exemplo quando o `APP_ORIGIN` mudar:
>
> ```bash
> SUPABASE_ACCESS_TOKEN='<token>' SUPABASE_PROJECT_REF='<ref>' APP_ORIGIN='https://<endereço>' node scripts/apply-auth-config.mjs
> ```

> **Plano gratuito:** o Supabase só aceita mudar os modelos de email e o limite de emails por hora quando o projeto tem SMTP próprio (sem ele, responde HTTP 400). O script já envia esses campos só junto com o SMTP; rode-o de novo depois de definir as variáveis `AUTH_SMTP_*`.

1. Crie o projeto na região **South America (São Paulo) — `sa-east-1`**. Anote a referência do projeto e a senha do banco (dono das migrações) no seu gerenciador de senhas. **Confira a região pelo host do pooler** (passo 9): ele precisa conter `sa-east-1`. Se aparecer outra região, apague o projeto e crie de novo antes de aplicar qualquer migração.
2. **Authentication → URL Configuration:**
   - _Site URL_: o domínio da aplicação do ambiente (o mesmo valor de `APP_ORIGIN`);
   - _Redirect URLs_: exatamente `<APP_ORIGIN>/auth/confirmar`, `<APP_ORIGIN>/auth/confirmar/convite/*` (U3: o cadastro feito a partir de um convite volta para ele), `<APP_ORIGIN>/auth/google/retorno` e `<APP_ORIGIN>/auth/recuperar` (U7). Nenhum outro endereço: a conferência do Auth (seção 7) recusa a lista com sobra ou falta.
3. **Authentication → Providers → Email:** confirmação de email ligada; senha mínima de 8 caracteres com letras e números.
4. **Authentication → Email Templates → Confirm signup:** copie o conteúdo de `supabase/templates/confirmation.html`. O link usa `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`: o endereço de volta é `/auth/confirmar`, ou `/auth/confirmar/convite/<código>` quando a pessoa segue um convite (BR10.6).
5. **Authentication → Rate Limits:** entradas e cadastros em 300 a cada 5 minutos (teto geral; os limites por pessoa são da aplicação).
6. **Authentication → SMTP Settings:** o provedor de email escolhido (seção 6).
7. Aplique as migrações pela primeira vez: o fluxo `deliver.yml` faz isso a cada merge. Para o primeiro deploy, rode-o fazendo o merge inicial.
8. **Papel `app_server`:** a migração cria o papel sem senha. No **SQL Editor**, defina a senha (gerada no seu gerenciador de senhas, só letras e números):

   ```sql
   alter role app_server with password '<senha-gerada>';
   ```

   A mesma senha vai na `DATABASE_URL` da Vercel (seção 3). Se as duas divergirem, `/api/saude` responde 503 e o banco recusa com `28P01 password authentication failed for user "app_server"`. O conserto mais curto é rodar o `alter role` com a senha que já está na Vercel: vale na hora, sem publicar de novo.

9. **Pooler:** em **Connect → Connection pooling**, anote o host do pooler (`aws-0-sa-east-1.pooler.supabase.com` ou o que o painel mostrar). A aplicação usa a porta do **modo de transação**; as migrações e o backup usam o **modo de sessão**.

## 3. Projeto Vercel

1. Crie o projeto com `npx vercel link` na raiz do repositório, sem conectar o repositório Git: quem publica é o `deliver.yml`, e a publicação por push também fica desligada por `vercel.json` (`git.deploymentEnabled: false`). O `vercel link` grava `.vercel/project.json`, de onde saem os segredos `VERCEL_ORG_ID` e `VERCEL_PROJECT_ID` do GitHub (seção 4); a pasta `.vercel` fica fora do git.
2. Confira que as funções ficam em `gru1` (Settings → Functions). Se o plano gratuito recusar, pare e decida antes de seguir (NFR6.2).
3. Desligue a proteção de prévias (Settings → Deployment Protection) para a URL de homologação ser alcançável pelo `deliver.yml`. Ela só recebe dados de teste.
   - **Endereço fixo de homologação:** cada publicação de prévia tem uma URL própria, mas o app só aceita ações vindas do `APP_ORIGIN` e os emails apontam para ele. Por isso o `deliver.yml` aponta o endereço do `APP_ORIGIN` de homologação (por exemplo `orcabeto-homologacao.vercel.app`) para cada publicação nova (`vercel alias set`) e faz as conferências por ele. Em produção, o `--environment=production` já entrega o domínio de produção do projeto.
   - **Destino explícito:** o `deliver.yml` passa `--environment=preview` ou `--environment=production` ao `vercel pull`, ao `vercel build` e ao `vercel deploy`. Sem isso, a Vercel tornou a primeira publicação do projeto, vinda da `develop`, uma publicação de produção, com as variáveis de produção, que ainda estavam vazias.
4. Cadastre as variáveis por ambiente (Production e Preview), **sem** o prefixo `NEXT_PUBLIC_` e com a opção **Sensitive desligada**: o `deliver.yml` monta a aplicação no GitHub Actions (`vercel pull` e `vercel build`) e precisa ler os valores. Para conferir os nomes: `npx vercel env ls preview` (ou `production`).

| Variável                     | Valor                                                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`               | `postgresql://app_server.<ref>:<senha>@<host-do-pooler>:6543/postgres?sslmode=require` (modo de transação) |
| `SUPABASE_URL`               | `https://<ref>.supabase.co`                                                                                |
| `SUPABASE_PUBLISHABLE_KEY`   | a chave publicável do projeto (Settings → API Keys)                                                        |
| `AUTH_ATTEMPT_HMAC_SECRET`   | 64 caracteres aleatórios, diferente por ambiente                                                           |
| `APP_ORIGIN`                 | o domínio da aplicação no ambiente                                                                         |
| `SMTP_HOST`, `SMTP_PORT`     | o servidor SMTP do provedor de email e a porta com TLS que ele indicar (465 ou 587) — seção 6              |
| `SMTP_USER`, `SMTP_PASSWORD` | a credencial SMTP do provedor, de preferência separada da usada pelo Supabase Auth                         |
| `INVITE_FROM`                | o endereço remetente dos convites, no domínio com SPF e DKIM                                               |
| `HEALTH_CHECK_TOKEN`         | 64 caracteres aleatórios, diferente por ambiente; o mesmo valor vai no segredo do ambiente no GitHub       |
| `SESSION_META_SECRET`        | U7: exatamente 64 caracteres aleatórios, diferente por ambiente (assina o cookie `session_meta`)           |
| `PRIVACY_CONTACT_EMAIL`      | U7: o email dos pedidos sobre dados pessoais, mostrado em "Privacidade e dados" (não é segredo)            |

## 4. GitHub

1. **Branches protegidas** (`develop` e `main`): exigir pull request, proibir push direto, exigir a verificação `ci`. Em `main`, exigir também `entrega-homologacao`.
2. **Ambientes** `homologacao` (liberado só para `develop`) e `producao` (liberado só para `main`, alterável só por você), cada um com:
   - segredos: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `HEALTH_CHECK_TOKEN` (U3) e, só em homologação, `E2E_TEST_PASSWORD`;
   - variáveis: `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST`, `APP_ORIGIN` (U7: o mesmo domínio da Vercel, usado pela conferência do Auth) e, só em homologação, `E2E_TEST_EMAIL`.

## 5. Conta de teste de homologação

O teste ponta a ponta de homologação não cria conta nem lê email. Crie uma vez a conta fixa:

1. No projeto de homologação, **Authentication → Users → Add user → Create new user**, com um email seu de teste e a opção _Auto Confirm User_ marcada.
2. Guarde a senha como segredo `E2E_TEST_PASSWORD` e o email como variável `E2E_TEST_EMAIL` do ambiente `homologacao`.
3. Entre uma vez pela aplicação de homologação com esse email e essa senha, sem o Google, para ativar a conta: aceite os termos e a política em "Antes de começar" e chegue ao início, que cria o "Pessoal". Sem esse aceite, a conferência do `deliver.yml` para em `/antes-de-comecar`.
4. **Nova versão dos termos ou da política** (`src/account/legal/`): quando a versão nova entra em vigor, toda conta volta para "Antes de começar", inclusive a de teste. Entre com ela e aceite de novo; senão a conferência de homologação falha.
5. **Troca de senha** (por exemplo pelo "Esqueci minha senha"): atualize o segredo na mesma hora, com `gh secret set E2E_TEST_PASSWORD --env homologacao`. Com o segredo antigo, a conferência fica parada em `/entrar`.
6. **Limpeza:** para zerar os lançamentos acumulados, apague o usuário e repita estes passos.
7. **"Cartão (referência)"** (intenção 261206, U5): o trabalho `semear` do `deliver.yml` (`scripts/seed-dashboard-reference.mjs`) mantém na conta de teste um cartão com esse nome, fechamento no dia 25, sem convidada, com cerca de 50 compras à vista na fatura do mês de ontem (`app.invoice_month(ontem, 25)`), espalhadas pelos três organizadores de referência e pelo Pessoal. Ele passa o identificador do cartão e o mês da fatura ao `conferir`, que mede a fatura com o Lighthouse junto com o painel. Nada a configurar: o passo é idempotente e não usa segredo novo. Não arquive nem renomeie esse cartão; se isso acontecer, a próxima semente cria outro com o mesmo nome. Depois de uma limpeza (passo 6), ele volta sozinho na próxima entrega.

## 6. Provedor de email

- Escolha um provedor com SMTP e pelo menos 300 emails por dia, com SPF e DKIM no domínio remetente; prefira processamento no Brasil (NFR7.5).
- Configure-o em **Authentication → SMTP Settings** dos dois projetos, para a confirmação de conta.
- **Convites (U3):** o servidor envia os emails de convite pelo mesmo provedor, por SMTP (Nodemailer). Cadastre `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `INVITE_FROM` na Vercel, em Production e Preview, com valores de cada ambiente (seção 3). Assim, as credenciais SMTP ficam no Supabase (confirmação de conta) e também na Vercel (convites); quando o provedor permitir, use uma credencial separada para cada uso.
- **Porta de saída:** antes do primeiro merge da U3 em `develop`, confira que as funções da Vercel conseguem abrir a porta SMTP do provedor. A conferência de SMTP do `deliver.yml` (etapa 7) chama `/api/saude/email` e prova a saída e a credencial sem enviar email. Se a porta for bloqueada, o plano alternativo é trocar o transporte pela API HTTP do mesmo provedor.
- **Cota:** a aplicação envia no máximo 100 emails de convite por dia (BR10.9), para deixar a maior parte da cota diária para os emails de conta.
- **Sem as variáveis SMTP:** convidar responde "O convite foi criado, mas o email não foi enviado. Tente reenviar." e o resto do produto continua funcionando.
- Liste o provedor como operador na política de privacidade e registre a região dele.
- **Escolha atual:** Brevo, provisório, por SMTP (`smtp-relay.brevo.com`, porta 587), com remetente `contato@orcabeto.com.br`. Cada ambiente usa duas chaves SMTP do Brevo: uma para o Supabase Auth, outra para os convites da Vercel. O Brevo processa os dados na União Europeia, não no Brasil: liste-o na política de privacidade com essa região.
- Localmente não há envio real: o capturador do Supabase local recebe os emails. `supabase/config.jsonc` expõe a porta SMTP dele (`54325`) e `scripts/local-env.mjs` grava `SMTP_HOST=127.0.0.1`, `SMTP_PORT=54325`, `INVITE_FROM`, usuário e senha vazios e um `HEALTH_CHECK_TOKEN` local no `.env.local`.

## 7. Autenticação completa (U7)

Antes do merge da U7 em cada ambiente, no painel do Supabase daquele projeto:

1. **Authentication → Providers → Google:** ligue o provedor com o ID e o segredo do cliente OAuth do Google Cloud daquele ambiente (um cliente para homologação, outro para produção). No Google Cloud, o endereço de volta autorizado é `https://<ref>.supabase.co/auth/v1/callback`. O segredo fica só no painel do Supabase.
   - **Modo de teste:** enquanto a tela de consentimento não for publicada, só entram as contas Google cadastradas em **Google Auth Platform → Audience → Test users** (até 100). As outras são barradas pelo próprio Google. Antes de produção, publique a tela de consentimento.
   - **Política de segurança:** o botão é um formulário que redireciona para o Supabase e de lá para o Google, e o navegador confere o `form-action` em cada redirecionamento. Por isso `src/platform/http/security-headers.ts` libera ali a origem do `SUPABASE_URL` e `https://accounts.google.com`. Os testes locais não cobrem o Google: confira o login com Google em homologação a cada mudança nesse arquivo.
2. **Authentication → Email Templates → Reset password:** copie `supabase/templates/recovery.html`, com o assunto "Crie uma nova senha no Orçabeto". O link leva a `{{ .SiteURL }}/auth/recuperar?token_hash={{ .TokenHash }}`, sem PKCE, e só o botão "Continuar" da página gasta o link (um leitor automático de emails não o gasta).
3. **Authentication → Sessions e Configuration:** token de acesso de 900 s (_JWT expiry_), rotação dos tokens de renovação ligada com intervalo de reuso de 10 s, expiração do link de email (_Email OTP expiration_) de 3600 s.
4. **Authentication → Rate Limits:** 30 emails por hora (confirmação e recuperação juntas).
5. **Authentication → SMTP Settings:** o SMTP próprio continua ligado (seção 6).
6. **URL Configuration:** os quatro endereços de volta da seção 2.
7. Na Vercel, cadastre `SESSION_META_SECRET` e `PRIVACY_CONTACT_EMAIL` (seção 3); no GitHub, a variável `APP_ORIGIN` de cada ambiente (seção 4).

A conferência do Auth (`scripts/check-auth-config.mjs`) lê a configuração pela API de gerenciamento antes das migrações e a cada segunda-feira (`auth-config.yml`), e compara só estes campos: `jwt_exp` (900), `refresh_token_rotation_enabled` (ligado), `security_refresh_token_reuse_interval` (10), `mailer_otp_exp` (3600), `rate_limit_email_sent` (30), `external_google_enabled` (ligado), `external_google_client_id` e `smtp_host` (preenchidos), `site_url` (o `APP_ORIGIN`) e `uri_allow_list` (exatamente os quatro endereços). A saída é "ok" ou os nomes dos campos que divergem, nunca os valores. Uma diferença bloqueia a publicação, salvo a saída de emergência (`volta-atras.md`).

**Esquema `app` fora da API de dados (renda do perfil, NFR2.4).** A mesma conferência lê também `GET /v1/projects/<ref>/postgrest` e confere que a lista de esquemas expostos (`db_schema`) não tem o `app`, onde ficam as fontes de renda. Se tiver, a saída é "A API de dados expõe o esquema app" e a publicação para. Para corrigir, no painel do Supabase daquele projeto:

1. **Project Settings → Data API → Exposed schemas:** deixe só os esquemas padrão (`public` e `graphql_public`); tire o `app` se ele estiver na lista e salve.
2. Rode a conferência de novo (comando abaixo) até a saída ser "ok"; depois, rode outra vez o fluxo `deliver.yml`.

A aplicação nunca usa a API de dados para o `app`: o servidor fala com o banco pelo papel `app_server`.

Para rodar a conferência na sua máquina:

```bash
SUPABASE_ACCESS_TOKEN='<token>' SUPABASE_PROJECT_REF='<ref>' APP_ORIGIN='https://<domínio>' node scripts/check-auth-config.mjs
```

Localmente, `supabase/config.jsonc` já traz a mesma configuração (token de 900 s, `otp_expiry` 3600, o modelo de recuperação e os endereços de volta). Depois de mudar o `config.jsonc`, reinicie o Supabase local (`npx supabase stop` e `npm run db:start`) para o Auth carregar a mudança. O Google não roda localmente: o botão "Entrar com Google" só funciona nos ambientes.

## 8. Estado dos ambientes

Atualizado em 2026-12-05, depois da primeira entrega completa de homologação. Referências, senhas e chaves ficam no gerenciador de senhas e nos segredos do GitHub e da Vercel, nunca aqui.

| Item                           | Homologação                                                                                                                                                       | Produção                                                                                                                                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projeto Supabase (`sa-east-1`) | Criado; 12 migrações aplicadas; senha do `app_server` definida; RLS em todas as tabelas                                                                           | Pendente                                                                                                                                                                                           |
| Auth (script da seção 2)       | Conferência "ok", com SMTP do Brevo e Google                                                                                                                      | Pendente                                                                                                                                                                                           |
| Cliente Google OAuth           | Projeto Google Cloud `Orcabeto`, tela de consentimento em modo de teste                                                                                           | Pendente                                                                                                                                                                                           |
| Conta de teste (seção 5)       | Criada                                                                                                                                                            | Não se aplica                                                                                                                                                                                      |
| Ambiente do GitHub             | `homologacao`: 4 variáveis e 7 segredos                                                                                                                           | `producao` criado, sem segredos                                                                                                                                                                    |
| Vercel (projeto `orcabeto`)    | 13 variáveis em Preview; endereço `orcabeto-homologacao.vercel.app`                                                                                               | Variáveis pendentes; endereço `orcabeto.vercel.app` até o domínio                                                                                                                                  |
| Publicação                     | No ar como prévia, funções em `gru1`. A primeira entrega completa passou em 2026-12-05: migrar, publicar e conferir, com o teste ponta a ponta da conta de teste. | Ainda não houve. `orcabeto.vercel.app` aponta para uma publicação quebrada, a primeira da `develop`, feita por engano como produção (seção 3). Ela é substituída na primeira publicação da `main`. |

**Domínio e email:** `orcabeto.com.br`, registrado no registro.br, com o DNS na Cloudflare.

- **Feito:**
  - os registros que bloqueavam email vindos do registro.br foram removidos: o MX nulo (`0 .`) e o SPF `v=spf1 -all`;
  - o Email Routing da Cloudflare encaminha `contato@orcabeto.com.br` para a caixa pessoal;
  - o remetente foi verificado no Brevo e o domínio foi autenticado lá (TXT `brevo-code` e DKIM `brevo1` e `brevo2._domainkey`).
- **SPF:** um registro só, o da Cloudflare (`include:_spf.mx.cloudflare.net`). O Brevo não precisa de SPF no domínio, porque usa o endereço de retorno dele.
- **DMARC:** está provisório em `p=none`, com relatórios para o Brevo (`rua`). Depois que um email real da homologação mostrar DKIM e DMARC aprovados (no Gmail: "Mostrar original"), passe para `p=quarantine`. Nunca crie um segundo registro `_dmarc`.
- **Falta:** em produção, apontar o domínio para a Vercel e trocar o `APP_ORIGIN`, rodando de novo o script da seção 2.

**Antes de produção:** publicar a tela de consentimento do Google, revisar os textos legais (incluindo o Brevo como operador) e conferir o backup.

**Conferido em 2026-12-11 (intenção 261206, Environment Provisioning):**

- **Homologação:** `/api/saude` respondeu `ok`, e o `entrega-homologacao` está verde no último commit de `develop` (fatias 1 a 3, com 21 migrações). O ambiente `homologacao` do GitHub tem as 4 variáveis e os 7 segredos da seção 4. A fatia 4 (U7, a 22ª migração) entra com o PR #14.
- **Produção:** nada criado ainda; o ambiente `producao` do GitHub tem 0 segredos e 0 variáveis. A ordem para criar tudo está em `producao.md`.
