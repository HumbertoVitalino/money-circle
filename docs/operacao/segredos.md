# Segredos

Nenhuma senha, chave ou credencial fica no código ou no repositório (NFR4.1). O repositório tem só os nomes, em `.env.example`.

## Onde cada segredo fica

| Segredo                                                                              | Onde fica                                                                                                             | Quem usa                                          |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `DATABASE_URL` (papel `app_server` no pooler, modo de transação)                     | Vercel, por ambiente; `.env.local` na sua máquina                                                                     | Só o servidor                                     |
| `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`                                          | Vercel, por ambiente; `.env.local`                                                                                    | Só o servidor                                     |
| `AUTH_ATTEMPT_HMAC_SECRET`                                                           | Vercel, por ambiente; `.env.local`                                                                                    | Só o servidor                                     |
| Senha do `app_server`                                                                | Gerenciador de senhas; aplicada no banco pelo SQL Editor                                                              | Você                                              |
| Credencial do dono do banco (`SUPABASE_DB_PASSWORD`)                                 | Gerenciador de senhas e segredo do ambiente no GitHub                                                                 | `deliver.yml` (migrar) e você (backup)            |
| `SUPABASE_ACCESS_TOKEN`                                                              | Segredo do ambiente no GitHub                                                                                         | `deliver.yml` (migrar)                            |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`                                 | Segredos dos ambientes no GitHub                                                                                      | `deliver.yml` (publicar)                          |
| `E2E_TEST_PASSWORD`                                                                  | Segredo do ambiente `homologacao`                                                                                     | `deliver.yml` (conferir)                          |
| Credenciais SMTP da confirmação de conta                                             | Configuração do Supabase Auth (painel)                                                                                | Supabase                                          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM` (convites, U3) | Vercel, por ambiente; `.env.local` aponta para o capturador local                                                     | Só o servidor (envio dos convites)                |
| `HEALTH_CHECK_TOKEN` (conferência de SMTP, U3)                                       | Vercel e segredo dos ambientes `homologacao` e `producao` no GitHub, 64 caracteres aleatórios, diferente por ambiente | `/api/saude/email` e `deliver.yml` (conferir)     |
| `BACKUP_PASSPHRASE`                                                                  | Só no gerenciador de senhas                                                                                           | Você (backup, lista de exclusões, `ops:redelete`) |
| `SESSION_META_SECRET` (U7, 64 caracteres)                                            | Vercel, por ambiente (Production e Preview separados); `.env.local` gerado no local                                   | Só o servidor (proxy e "Antes de começar")        |
| `PRIVACY_CONTACT_EMAIL` (U7, não é segredo)                                          | Vercel, por ambiente; `.env.local`                                                                                    | "Privacidade e dados"                             |
| ID e segredo do cliente Google (U7)                                                  | Painel do Supabase Auth de cada ambiente (Providers → Google); nunca na Vercel nem no GitHub                          | Supabase                                          |

## Regras

- Nenhuma variável usa o prefixo `NEXT_PUBLIC_`: o navegador não recebe nenhuma delas. O teste `e2e/u1/privacy.spec.ts` e o CI procuram os nomes e os valores no pacote do navegador.
- `.gitignore` cobre `.env*.local`.
- O CI roda a varredura de segredos (gitleaks) em todo pull request; um achado bloqueia o merge.
- Pull requests nunca recebem segredos de homologação ou de produção.
- Cada ambiente tem valores próprios: nunca copie um segredo de homologação para produção.

## Trocar um segredo

Troque imediatamente se o repositório, a sua conta do GitHub, da Vercel ou do Supabase, ou a sua máquina forem expostos.

1. **Senha do `app_server`:** gere outra; no SQL Editor do projeto, `alter role app_server with password '<nova>';`; atualize `DATABASE_URL` na Vercel e publique de novo (Redeploy).
2. **Senha do dono do banco:** Settings → Database → Reset database password; atualize `SUPABASE_DB_PASSWORD` no ambiente do GitHub e o seu gerenciador de senhas.
3. **`SUPABASE_ACCESS_TOKEN`:** revogue em Account → Access Tokens, crie outro e atualize o segredo.
4. **`VERCEL_TOKEN`:** revogue em Account Settings → Tokens, crie outro e atualize o segredo.
5. **`AUTH_ATTEMPT_HMAC_SECRET`:** gere outro e atualize na Vercel. As contagens do limitador recomeçam do zero.
6. **Chave publicável do Supabase:** gere outra em Settings → API Keys, atualize `SUPABASE_PUBLISHABLE_KEY` e revogue a antiga.
7. **Credenciais SMTP dos convites:** troque a senha no provedor de email, atualize `SMTP_PASSWORD` (e `SMTP_USER`, se mudou) na Vercel e publique de novo. Se o provedor usar a mesma credencial para a confirmação de conta, atualize também o painel do Supabase (Authentication → SMTP Settings).
8. **`HEALTH_CHECK_TOKEN`:** gere outro (64 caracteres aleatórios) e atualize ao mesmo tempo na Vercel e no segredo do ambiente no GitHub; publique de novo.
9. **`SESSION_META_SECRET` (U7):** gere outro com exatamente 64 caracteres aleatórios, atualize na Vercel e publique de novo. Os cookies `session_meta` antigos deixam de valer e são regravados na próxima página, sem tirar ninguém da sessão; a contagem dos 30 dias parados recomeça daquele momento.
10. **Segredo do cliente Google (U7):** gere outro no Google Cloud (Credentials → o cliente OAuth → Reset secret), cole no painel do Supabase Auth (Providers → Google) e apague o antigo no Google Cloud.
11. Depois de qualquer troca, confira `/api/saude`, `/api/saude/email` e `/api/saude/config` (as duas com o cabeçalho `x-health-check-token`) e uma entrada em homologação.
