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

1. Crie o projeto na região **South America (São Paulo) — `sa-east-1`**. Anote a referência do projeto e a senha do banco (dono das migrações) no seu gerenciador de senhas.
2. **Authentication → URL Configuration:**
   - _Site URL_: o domínio da aplicação do ambiente (o mesmo valor de `APP_ORIGIN`);
   - _Redirect URLs_: `<APP_ORIGIN>/auth/confirmar` e `<APP_ORIGIN>/auth/confirmar/convite/*` (U3: o cadastro feito a partir de um convite volta para ele).
3. **Authentication → Providers → Email:** confirmação de email ligada; senha mínima de 8 caracteres com letras e números.
4. **Authentication → Email Templates → Confirm signup:** copie o conteúdo de `supabase/templates/confirmation.html`. O link usa `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`: o endereço de volta é `/auth/confirmar`, ou `/auth/confirmar/convite/<código>` quando a pessoa segue um convite (BR10.6).
5. **Authentication → Rate Limits:** entradas e cadastros em 300 a cada 5 minutos (teto geral; os limites por pessoa são da aplicação).
6. **Authentication → SMTP Settings:** o provedor de email escolhido (seção 6).
7. Aplique as migrações pela primeira vez: o fluxo `deliver.yml` faz isso a cada merge. Para o primeiro deploy, rode-o fazendo o merge inicial.
8. **Papel `app_server`:** a migração cria o papel sem senha. No **SQL Editor**, defina a senha (gerada no seu gerenciador de senhas, só letras e números):

   ```sql
   alter role app_server with password '<senha-gerada>';
   ```

9. **Pooler:** em **Connect → Connection pooling**, anote o host do pooler (`aws-0-sa-east-1.pooler.supabase.com` ou o que o painel mostrar). A aplicação usa a porta do **modo de transação**; as migrações e o backup usam o **modo de sessão**.

## 3. Projeto Vercel

1. Importe o repositório como um projeto Next.js. A publicação automática por push fica desligada por `vercel.json` (`git.deploymentEnabled: false`): quem publica é o `deliver.yml`.
2. Confira que as funções ficam em `gru1` (Settings → Functions). Se o plano gratuito recusar, pare e decida antes de seguir (NFR6.2).
3. Desligue a proteção de prévias (Settings → Deployment Protection) para a URL de homologação ser alcançável pelo `deliver.yml`. Ela só recebe dados de teste.
4. Cadastre as variáveis por ambiente (Production e Preview), **sem** o prefixo `NEXT_PUBLIC_`:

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

## 4. GitHub

1. **Branches protegidas** (`develop` e `main`): exigir pull request, proibir push direto, exigir a verificação `ci`. Em `main`, exigir também `entrega-homologacao`.
2. **Ambientes** `homologacao` (liberado só para `develop`) e `producao` (liberado só para `main`, alterável só por você), cada um com:
   - segredos: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `HEALTH_CHECK_TOKEN` (U3) e, só em homologação, `E2E_TEST_PASSWORD`;
   - variáveis: `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST` e, só em homologação, `E2E_TEST_EMAIL`.

## 5. Conta de teste de homologação

O teste ponta a ponta de homologação não cria conta nem lê email. Crie uma vez a conta fixa:

1. No projeto de homologação, **Authentication → Users → Add user → Create new user**, com um email seu de teste e a opção _Auto Confirm User_ marcada.
2. Guarde a senha como segredo `E2E_TEST_PASSWORD` e o email como variável `E2E_TEST_EMAIL` do ambiente `homologacao`.
3. Entre uma vez pela aplicação de homologação para ativar a conta (cria o "Pessoal").
4. **Limpeza:** para zerar os lançamentos acumulados, apague o usuário e repita estes passos.

## 6. Provedor de email

- Escolha um provedor com SMTP e pelo menos 300 emails por dia, com SPF e DKIM no domínio remetente; prefira processamento no Brasil (NFR7.5).
- Configure-o em **Authentication → SMTP Settings** dos dois projetos, para a confirmação de conta.
- **Convites (U3):** o servidor envia os emails de convite pelo mesmo provedor, por SMTP (Nodemailer). Cadastre `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `INVITE_FROM` na Vercel, em Production e Preview, com valores de cada ambiente (seção 3). Assim, as credenciais SMTP ficam no Supabase (confirmação de conta) e também na Vercel (convites); quando o provedor permitir, use uma credencial separada para cada uso.
- **Porta de saída:** antes do primeiro merge da U3 em `develop`, confira que as funções da Vercel conseguem abrir a porta SMTP do provedor. A conferência de SMTP do `deliver.yml` (etapa 7) chama `/api/saude/email` e prova a saída e a credencial sem enviar email. Se a porta for bloqueada, o plano alternativo é trocar o transporte pela API HTTP do mesmo provedor.
- **Cota:** a aplicação envia no máximo 100 emails de convite por dia (BR10.9), para deixar a maior parte da cota diária para os emails de conta.
- **Sem as variáveis SMTP:** convidar responde "O convite foi criado, mas o email não foi enviado. Tente reenviar." e o resto do produto continua funcionando.
- Liste o provedor como operador na política de privacidade e registre a região dele.
- Localmente não há envio real: o capturador do Supabase local recebe os emails. `supabase/config.jsonc` expõe a porta SMTP dele (`54325`) e `scripts/local-env.mjs` grava `SMTP_HOST=127.0.0.1`, `SMTP_PORT=54325`, `INVITE_FROM`, usuário e senha vazios e um `HEALTH_CHECK_TOKEN` local no `.env.local`.
