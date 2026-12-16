# Esteira de Entrega — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `security-design.md`, `reliability-design.md`, `performance-design.md`, `scalability-design.md`, `observability-design.md` e `logical-components.md` da U7; `functional-spec.md`; `components` e `contract-summary`.

A esteira da U1 continua: `ci.yml` em todo pull request, e `deliver.yml` a cada merge em `develop` (homologação) e em `main` (produção), com migrar, publicar e conferir.

## O que a U7 muda

| Etapa | Mudança | Gate |
|---|---|---|
| CI (`ci.yml`) | Sem etapa nova, mas a etapa do teste de build da U1 (NFR4.2), que procura nomes de variáveis do servidor no pacote do navegador, ganha `SESSION_META_SECRET` na lista dentro do `ci.yml`. O `npm run verify` roda os testes da U7 no Supabase local com a configuração de `config.jsonc` (token de 900 s, `otp_expiry` 3600, modelo de recuperação, pg_cron). O apoio `liveIdentity` cria a sessão das pessoas de teste. Os testes de restauração e de `ops:redelete` rodam no Supabase local | Testes, tipos, lint, formatação e piso de 80% |
| Pré-requisitos antes do merge em `develop` | Você cadastra, em homologação: o cliente Google e a configuração do Auth de `infrastructure-specification.md`, o modelo de recuperação, e `SESSION_META_SECRET` e `PRIVACY_CONTACT_EMAIL` na Vercel | A configuração do Auth é conferida antes das migrações; as variáveis da Vercel e o cliente Google, na etapa 7 (abaixo) |
| Conferência de configuração do Auth (`deliver.yml`, nova etapa antes das migrações) | Ver "Conferência da configuração do Auth" abaixo | Diferença bloqueia a publicação, salvo a saída de emergência |
| Migrações (etapa 5) | Aplica as duas migrações da U7. Elas só acrescentam tabelas, funções e tarefas, e a função `assert_live_session` chega antes do código que a chama, então o código anterior continua funcionando com o esquema novo | Falha bloqueia |
| Publicação (etapa 6) | Publica o código da U7. A mudança de `withPersonTransaction` e do `proxy.ts` entra no mesmo deploy que as telas | — |
| Conferência (etapa 7) | Ganha quatro conferências: (1) `/politica-de-privacidade` e `/termos-de-uso` respondem 200 sem sessão; (2) `/auth/google/retorno` sem código leva a `/entrar` sem erro técnico; (3) `/api/saude/config`, com o cabeçalho `HEALTH_CHECK_TOKEN`, responde "ok" só se `SESSION_META_SECRET` tem 64 caracteres, como definido em `infrastructure-specification.md`, e `PRIVACY_CONTACT_EMAIL` é um email válido, sem devolver valor nenhum; (4) o Google do ambiente responde: `GET <SUPABASE_URL>/auth/v1/authorize?provider=google` devolve redirecionamento para `accounts.google.com` com `client_id` preenchido | Falha em homologação bloqueia a promoção; em produção, leva à volta atrás |
| Liberação para produção (merge de `develop` em `main`) | A lista de verificação de liberação ganha: login real pelo Google em homologação (conta nova, conta existente com o mesmo email, cancelar); tela de consentimento do cliente de produção em "Em produção", conferida no Google Cloud, e um login em produção logo depois do merge com uma conta Google que não está na lista de teste; revisão dos textos v1 pelo dono do produto, com os serviços e os prazos de NFR7.20 e NFR12.2; configuração do Auth e do Google em produção; restauração testada com `ops:redelete`. Com a U7 em produção, o cadastro abre para pessoas de fora | Você marca a lista no pull request |

## Conferência da configuração do Auth

- **Como lê:** `scripts/check-auth-config.mjs` chama `GET https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/config/auth` com o `SUPABASE_ACCESS_TOKEN` e o `SUPABASE_PROJECT_REF` que o job `migrate` do `deliver.yml` já usa.
- **Sem imprimir segredos:** a resposta inteira nunca é impressa nem gravada. O script lê só os campos da tabela abaixo, numa lista fechada, e a saída diz apenas o nome de cada campo que diverge, ou "ok". Campos com segredo (senha SMTP, segredo do Google) não são lidos, nem para comparar.
- **Campos conferidos:**

| Campo da API | Valor esperado | Nome em `config.jsonc` |
|---|---|---|
| `jwt_exp` | 900 | `auth.jwt_expiry` |
| `refresh_token_rotation_enabled` | true | `auth.enable_refresh_token_rotation` |
| `security_refresh_token_reuse_interval` | 10 | `auth.refresh_token_reuse_interval` |
| `mailer_otp_exp` | 3600 | `auth.email.otp_expiry` |
| `rate_limit_email_sent` | 30 | `auth.rate_limit.email_sent` |
| `external_google_enabled` | true | `auth.external.google.enabled` |
| `external_google_client_id` | preenchido (só se confere que não está vazio) | `auth.external.google.client_id` |
| `smtp_host` | preenchido (SMTP próprio ligado) | `auth.email.smtp.host` |
| `site_url` | o `APP_ORIGIN` do ambiente | `auth.site_url` |
| `uri_allow_list` | exatamente os endereços do ambiente: `/auth/confirmar`, `/auth/confirmar/convite/*`, `/auth/google/retorno` e `/auth/recuperar` no domínio dele | `auth.additional_redirect_urls` |

- A "detecção de reuso" do desenho NFR é a rotação ligada com o intervalo de reuso de 10 s; o Supabase não tem outro interruptor para ela.
- **Deriva entre merges:** um workflow novo, `auth-config.yml`, roda o mesmo script toda segunda-feira às 09:00 UTC e também aceita disparo manual (`workflow_dispatch`). Um workflow agendado roda só na branch padrão (`main`), e cada ambiente do GitHub libera os seus segredos só à sua branch. Por isso o agendamento tem dois jobs: um confere produção ali mesmo, com o ambiente `producao`; o outro dispara o mesmo workflow na branch `develop` (`gh workflow run auth-config.yml --ref develop`, com `GITHUB_TOKEN` e permissão `actions: write`), e essa execução confere homologação com o ambiente `homologacao`. Uma falha aparece como execução falha no GitHub, que avisa você por email.
- **Saída de emergência:** para publicar uma correção urgente com a configuração ainda divergente, o `deliver.yml` ganha um segundo gatilho, `workflow_dispatch`, ao lado do `push` que já existe, com a entrada `skip_auth_config_check` e um motivo obrigatório; disparado na branch `develop` ou `main`, ele publica o ambiente dessa branch. O motivo fica no resumo da execução. `docs/operacao/volta-atras.md` descreve esse caminho e pede que a configuração seja corrigida no mesmo dia, conferida pelo `auth-config.yml`.

## Segredos

| Segredo | Onde | Quem cadastra |
|---|---|---|
| ID e segredo do cliente Google | Painel do Supabase Auth de cada ambiente (Providers → Google) | Você, antes do merge em cada ambiente |
| `SESSION_META_SECRET` | Variáveis da Vercel, Production e Preview, separadas por ambiente; `.env.local` gerado no local | Você; a troca invalida os cookies `session_meta`, sem tirar ninguém da sessão |
| `PRIVACY_CONTACT_EMAIL` | Variáveis da Vercel por ambiente (não é segredo, mas fica fora do código) | Você |

Nada disso vai para o repositório; o `.env.example` traz só os nomes, e o teste de build da U1 (NFR4.2) procura também os nomes novos no pacote do navegador.

## Volta atrás

- **Código:** a volta atrás da U1 (`docs/operacao/volta-atras.md`) vale. O código anterior não chama `assert_live_session` nem as tabelas novas, então funciona com o esquema da U7.
- **Configuração do Auth:** voltar o código não exige voltar a configuração. O token de 900 s e o modelo de recuperação funcionam com o código anterior; o provedor Google pode ficar ligado sem botão na tela.
- **Tarefas agendadas:** uma migração nova faz `cron.unschedule` das quatro tarefas, se for preciso desligá-las.
- **Dados:** a exclusão de conta não tem volta por desenho. Uma restauração de backup é seguida de `ops:redelete`, para não trazer de volta quem se excluiu.
