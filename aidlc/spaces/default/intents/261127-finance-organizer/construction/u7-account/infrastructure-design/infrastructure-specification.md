# Especificação de Infraestrutura — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- O desenho NFR da U7: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`.
- `functional-spec.md` da U7, `components` e `contract-summary`.
- A infraestrutura da U1 e da U3, que continua valendo: funções da Vercel em `gru1`, Postgres do Supabase em `sa-east-1`, SMTP da Resend no Supabase Auth e na Vercel, configuração remota do Auth pelo painel, registrada em `docs/operacao/ambientes.md`.

A U7 não cria serviço novo. Ela liga o provedor Google e a extensão pg_cron, ajusta a configuração do Supabase Auth, acrescenta duas variáveis de ambiente e um modelo de email, e traz as migrações e os roteiros de operação.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute | As mesmas funções da Vercel em `gru1`. A página do Perfil que hospeda a exclusão declara `maxDuration = 30` | NFR1.26; o plano gratuito da Vercel aceita até 60 s |
| Tarefas agendadas | pg_cron no próprio Postgres, habilitado pela migração escrita à mão: `revoke_idle_sessions` (06:15 UTC), `cleanup_unactivated_users` (06:30 UTC), `purge_deletion_log` (06:45 UTC) e `purge_recovery_link_use` (07:00 UTC) | Sem agendador externo; pg_cron está no plano gratuito |
| Rede | Saídas que já existem: Supabase Auth → Google (OAuth) e Supabase Auth → Resend (SMTP). O navegador vai ao Google só no redirecionamento do login | NFR14.1; nenhuma porta nova nas funções da Vercel |
| Armazenamento | Tabelas novas no mesmo Postgres em `sa-east-1`: `app.policy_acceptance`, `app.account_deletion_log`, `app.recovery_link_use` e `private.job_run_log` | NFR6.4 |
| Ambientes | Local, homologação e produção, como na U1. Cada ambiente tem o seu cliente Google, com os seus endereços de volta | NFR14.12 |
| IaC | Migrações em `supabase/migrations/`, aplicadas pelo `deliver.yml`. A configuração local do Auth em `supabase/config.jsonc`. A remota pelo painel, com cada valor em `docs/operacao/ambientes.md` e conferida automaticamente pelo `deliver.yml` (`cicd-pipeline.md`) | O painel não tem IaC no plano gratuito; a conferência evita deriva |
| Configuração do Supabase Auth (local, homologação e produção) | `jwt_expiry` = 900; detecção de reuso ligada, com `refresh_token_reuse_interval` = 10; `otp_expiry` = 3600; limite de emails por hora = 30; provedor Google ligado com o ID e o segredo do cliente de cada ambiente; endereços de volta só do domínio do ambiente (`/auth/confirmar`, `/auth/confirmar/convite/*`, `/auth/google/retorno`, `/auth/recuperar`) | NFR14.8, NFR14.12, NFR14.15, NFR14.16 |
| Configuração local (`supabase/config.jsonc`) | Passa a ter `jwt_expiry` = 900; `additional_redirect_urls` com `http://localhost:3000/auth/google/retorno` e `http://localhost:3000/auth/recuperar`, além dos endereços da U1 e da U3; `auth.rate_limit.email_sent` = 30; `auth.email.template.recovery` apontando para `./supabase/templates/recovery.html`; detecção de reuso como hoje (rotação ligada, intervalo 10) | Os testes de CI rodam com os mesmos valores dos ambientes |
| Modelo de email | `supabase/templates/recovery.html`, com o link `{{ .SiteURL }}/auth/recuperar?token_hash={{ .TokenHash }}`. Local em `config.jsonc` (`auth.email.template.recovery`); remoto copiado no painel | security-design §5 |
| Cliente Google | Dois clientes OAuth "Aplicativo da Web" separados no Google Cloud, um por ambiente, cada um com uma só URL de retorno autorizada: `https://<ref do projeto>.supabase.co/auth/v1/callback` do Supabase do ambiente. Tela de consentimento do tipo "Externo", só com os escopos não sensíveis `openid`, `email` e `profile`, com o nome do produto, os links da política e dos termos e o domínio autorizado. Homologação pode ficar em "Teste", com as suas contas de teste listadas. Produção fica em "Em produção" antes do cadastro abrir: em "Teste", só contas listadas conseguem entrar. Localmente, o Google fica desligado: os testes simulam a identidade (security-design §4) | NFR14.12, NFR14.14 |
| Variáveis de ambiente novas (Vercel, Production e Preview, por ambiente) | `SESSION_META_SECRET` (64 caracteres aleatórios, diferente por ambiente) e `PRIVACY_CONTACT_EMAIL`. Localmente, `scripts/local-env.mjs` grava valores de teste no `.env.local` | NFR4.7 |
| Documentação | `docs/operacao/ambientes.md` (seção 2: duração do token, rotação e intervalo de reuso, OTP, limite de emails, modelo "Reset password" copiado de `recovery.html`, endereços de volta novos; nova seção Google com os dois clientes, a URL de retorno e o estado da tela de consentimento; seção 3: as variáveis novas), `docs/operacao/segredos.md` (troca de `SESSION_META_SECRET` e do segredo Google), `docs/operacao/backup.md` e `scripts/backup.sh` (retenção de 35 dias por data, exportação da lista de exclusões), um novo roteiro de restauração com `npm run ops:redelete`, `docs/operacao/observabilidade.md` (consulta diária da U7) e a lista de verificação de liberação (login real pelo Google, revisão dos textos) | NFR12.2, NFR12.3, NFR13.16, NFR7.19 |
| Tamanho | Sem mudança | Volume pequeno (NFR10) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Supabase Auth | Login por email e Google, recuperação, sessões | Valores da linha "Configuração do Supabase Auth" acima, nos três ambientes | O plano gratuito permite todos esses ajustes; o tempo de inatividade da sessão do provedor não é usado |
| Google Cloud (OAuth) | Provedor de identidade | Um cliente por ambiente; segredo só no painel do Supabase Auth | Nenhum dado do produto vai ao Google |
| Resend (SMTP) | Emails de confirmação e de recuperação, pelo Supabase Auth | O SMTP próprio da U1; remetente `no-reply@` do domínio; limite do Auth de 30 por hora | Já configurado na U1 e na U3 |
| Postgres do Supabase | Aceites, lista de exclusões, marcador de links, registro das tarefas, funções restritas e pg_cron | Migração gerada (tabelas e índices) e migração escrita à mão (Row Level Security, funções, extensão, tarefas) | Entra no backup da U1; a lista de exclusões também é exportada à parte |
| pg_cron | Agendador das quatro tarefas da U7 | Extensão habilitada no esquema `extensions`; as tarefas rodam como dono e gravam em `private.job_run_log` | Horários em UTC |
| Vercel | Funções e variáveis | Duas variáveis novas; `maxDuration = 30` na página do Perfil | `gru1` |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Provedor de email (Resend) | U1 | U1 (confirmação), U3 (convites), U7 (recuperação) | O limite de 30 por hora do Auth vale para confirmação e recuperação juntas; os convites usam a credencial da Vercel com o teto próprio da U3 |
| `withPersonTransaction` | U1 | U1 a U7 | A U7 muda a assinatura (identidade com sessão) e acrescenta `private.assert_live_session` no comando de abertura; todos os chamadores passam a ser conferidos |
| Configuração do Supabase Auth | U1 | U1, U3, U7 | A U7 encurta o token de acesso para 900 s, o que afeta todas as unidades: a renovação continua automática no `proxy.ts` |
| pg_cron | U7 | U7 | Só o dono do banco agenda; nenhuma tarefa é executável por `authenticated` |
