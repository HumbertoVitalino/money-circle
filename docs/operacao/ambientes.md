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
   - _Redirect URLs_: `<APP_ORIGIN>/auth/confirmar`.
3. **Authentication → Providers → Email:** confirmação de email ligada; senha mínima de 8 caracteres com letras e números.
4. **Authentication → Email Templates → Confirm signup:** copie o conteúdo de `supabase/templates/confirmation.html`. O link usa `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email`.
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

| Variável                   | Valor                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`             | `postgresql://app_server.<ref>:<senha>@<host-do-pooler>:6543/postgres?sslmode=require` (modo de transação) |
| `SUPABASE_URL`             | `https://<ref>.supabase.co`                                                                                |
| `SUPABASE_PUBLISHABLE_KEY` | a chave publicável do projeto (Settings → API Keys)                                                        |
| `AUTH_ATTEMPT_HMAC_SECRET` | 64 caracteres aleatórios, diferente por ambiente                                                           |
| `APP_ORIGIN`               | o domínio da aplicação no ambiente                                                                         |

## 4. GitHub

1. **Branches protegidas** (`develop` e `main`): exigir pull request, proibir push direto, exigir a verificação `ci`. Em `main`, exigir também `entrega-homologacao`.
2. **Ambientes** `homologacao` (liberado só para `develop`) e `producao` (liberado só para `main`, alterável só por você), cada um com:
   - segredos: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` e, só em homologação, `E2E_TEST_PASSWORD`;
   - variáveis: `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST` e, só em homologação, `E2E_TEST_EMAIL`.

## 5. Conta de teste de homologação

O teste ponta a ponta de homologação não cria conta nem lê email. Crie uma vez a conta fixa:

1. No projeto de homologação, **Authentication → Users → Add user → Create new user**, com um email seu de teste e a opção _Auto Confirm User_ marcada.
2. Guarde a senha como segredo `E2E_TEST_PASSWORD` e o email como variável `E2E_TEST_EMAIL` do ambiente `homologacao`.
3. Entre uma vez pela aplicação de homologação para ativar a conta (cria o "Pessoal").
4. **Limpeza:** para zerar os lançamentos acumulados, apague o usuário e repita estes passos.

## 6. Provedor de email

- Escolha um provedor com SMTP e pelo menos 300 emails por dia, com SPF e DKIM no domínio remetente; prefira processamento no Brasil (NFR7.5).
- Configure-o em **Authentication → SMTP Settings** dos dois projetos. As credenciais ficam só no Supabase.
- Liste o provedor como operador na política de privacidade e registre a região dele.
- Localmente não há envio real: o capturador do Supabase local recebe os emails.
