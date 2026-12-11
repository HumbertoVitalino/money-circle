# Criar a produção

Roteiro para criar o ambiente de produção, na ordem em que cada passo depende do anterior. Os detalhes de cada painel estão em `ambientes.md` (seções 2 a 7); aqui fica a ordem, o que conferir e onde anotar. Senhas, chaves e referências vão para o gerenciador de senhas e para os segredos do GitHub e da Vercel, nunca para este arquivo.

**Quando:** depois do merge do PR #14 (fatia 4) em `develop`, com a homologação verde, e antes do pull request de `develop` em `main` (intenção 261206, Environment Provisioning, Q1). A produção só é usada nessa promoção.

**Quanto tempo:** cerca de 1 hora e meia, com as quatro contas abertas: Supabase, Google Cloud, Vercel e Cloudflare.

## 1. Supabase de produção

1. Crie o projeto na região **South America (São Paulo) — `sa-east-1`**. É o segundo projeto gratuito, e a homologação usa o primeiro. Anote a referência e a senha do banco.
2. Em **Connect → Connection pooling**, confira que o host do pooler contém `sa-east-1`. Se não contiver, apague o projeto e crie de novo, antes de qualquer migração.
3. **Project Settings → Data API → Exposed schemas:** só `public` e `graphql_public`.
4. Em **Account → Access Tokens**, gere um token só para a produção.
   - **Conferir:** o painel mostra o projeto como `ACTIVE_HEALTHY`, na região `sa-east-1`.

## 2. Google de produção

1. No Google Cloud, no projeto `Orcabeto`, crie um **segundo cliente OAuth** (aplicativo da Web) só para produção.
2. Em **Authorized redirect URIs**, coloque `https://<ref-de-produção>.supabase.co/auth/v1/callback`.
3. Na **tela de consentimento**, coloque o nome, o logo, o domínio `orcabeto.com.br` e os links `https://orcabeto.com.br/` da política e dos termos. Depois clique em **Publish app**, para sair de "Teste" e ir para "Em produção".
   - **Conferir:** a tela de consentimento mostra "Em produção". A publicação pode pedir verificação do Google se houver escopos sensíveis; o login só usa email e perfil, que não pedem.

## 3. Brevo

1. Gere **duas chaves SMTP novas**: uma para o Supabase Auth de produção, outra para os convites da Vercel de produção. Não reuse as de homologação.

## 4. Auth do Supabase de produção

Use `APP_ORIGIN=https://orcabeto.vercel.app` agora. O domínio entra só depois da primeira publicação (`liberacao.md`, "Apontar o domínio").

1. Rode o atalho de `ambientes.md`, seção 2, com as variáveis `AUTH_SMTP_*` (a primeira chave do Brevo) e `GOOGLE_CLIENT_*` (o cliente da etapa 2):

   ```bash
   SUPABASE_ACCESS_TOKEN='<token>' SUPABASE_PROJECT_REF='<ref>' APP_ORIGIN='https://orcabeto.vercel.app' \
   AUTH_SMTP_HOST='smtp-relay.brevo.com' AUTH_SMTP_PORT='587' AUTH_SMTP_USER='<usuário>' \
   AUTH_SMTP_PASSWORD='<chave>' AUTH_SMTP_SENDER_EMAIL='contato@orcabeto.com.br' \
   GOOGLE_CLIENT_ID='<id>' GOOGLE_CLIENT_SECRET='<segredo>' node scripts/apply-auth-config.mjs
   ```

   O script envia também os modelos de email de `supabase/templates/` (confirmação e recuperação), porque o SMTP está definido.

   - **Conferir:** o script termina em `ok`. Ele roda a mesma conferência do `deliver.yml`.

## 5. Vercel, ambiente Production

No projeto `orcabeto`, cadastre em **Production** as 13 variáveis da tabela de `ambientes.md`, seção 3, com **Sensitive desligada**:

| Variável                                                              | Valor em produção                                                                            |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                        | `app_server` do projeto de produção, porta 6543, com a senha que você vai definir no passo 7 |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`                            | Do projeto de produção                                                                       |
| `AUTH_ATTEMPT_HMAC_SECRET`, `HEALTH_CHECK_TOKEN`                      | 64 caracteres aleatórios novos, diferentes dos de homologação                                |
| `SESSION_META_SECRET`                                                 | Exatamente 64 caracteres aleatórios novos                                                    |
| `APP_ORIGIN`                                                          | `https://orcabeto.vercel.app` (vira `https://orcabeto.com.br` depois)                        |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM` | O Brevo, com a segunda chave da etapa 3; `INVITE_FROM` = `contato@orcabeto.com.br`           |
| `PRIVACY_CONTACT_EMAIL`                                               | `contato@orcabeto.com.br`                                                                    |

- **Conferir:** `npx vercel env ls production` lista os 13 nomes.

## 6. GitHub, ambiente `producao`

1. **Segredos:** `SUPABASE_ACCESS_TOKEN` (o token da etapa 1), `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` e `HEALTH_CHECK_TOKEN` (o mesmo valor da Vercel).
2. **Variáveis:** `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST` e `APP_ORIGIN=https://orcabeto.vercel.app`.
3. Confira que o ambiente só aceita a branch `main`.
   - **Conferir:** `gh api repos/<dono>/money-circle/environments/producao/secrets --jq .total_count` dá 6, e `.../variables` dá 3.

## 7. Senha do `app_server`

Ela só pode ser definida depois que as migrações criam o papel, ou seja, na primeira publicação. Na sequência de `liberacao.md`:

1. Faça o merge do pull request de `develop` em `main`.
2. O `migrar` aplica as 22 migrações. O `publicar` sobe o código, e o `conferir` falha em `/api/saude` com 503, porque o `app_server` ainda não tem senha. **Isso é esperado na primeira vez.**
3. No **SQL Editor** do projeto de produção, rode `alter role app_server with password '<a senha da DATABASE_URL>';`.
4. Rode o `deliver.yml` à mão em `main` (`workflow_dispatch`), sem pular a conferência. O `entrega-producao` precisa ficar verde.

Para evitar o vermelho do passo 2, aplique as migrações antes do merge, a partir de `develop` atualizada, e defina a senha logo depois. O `migrar` então não encontra nada pendente. O comando é o mesmo do `deliver.yml`, com a URL do pooler em modo de sessão (porta 5432, como em `backup.md`):

```bash
npx supabase db push --remote='postgresql://postgres.<ref>:<senha-do-dono>@<host-do-pooler>:5432/postgres?sslmode=require' --yes
```

## 8. Depois

1. Continue em `liberacao.md`, "Logo depois do merge" e "Apontar o domínio".
2. Atualize `ambientes.md`, seção 8, com o estado da produção.
3. Com a produção no domínio, crie o monitor de disponibilidade e rode o fluxo `indicators.yml` à mão uma vez (`observabilidade.md`, "Alertas de produção").
4. Passe o DMARC para `p=quarantine` depois que um email real de produção mostrar DKIM e DMARC aprovados (`ambientes.md`, seção 8).
