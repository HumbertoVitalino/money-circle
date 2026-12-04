# Especificação de Infraestrutura — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- O NFR Design da U1: `construction/u1-walking-skeleton/nfr-design/` (`security-design.md`, `performance-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`).
- Os componentes em `inception/domain-design/components.md`.
- O desenho funcional em `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- A publicação única de `inception/contract-design/contract-summary.md`.
- As respostas Q1–Q3 de `infrastructure-design-questions.md`.

**Por que não há AWS:** a infraestrutura é a Vercel, o Supabase e o GitHub, como as práticas da equipe definem. Não há recurso na AWS.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções sem servidor da Vercel (runtime Node.js), uma aplicação Next.js; arquivos estáticos na borda da Vercel | Publicação única (Units Generation, Q6); sem servidor para manter |
| Região das funções | `gru1` (São Paulo), fixada na configuração versionada da Vercel | NFR6.2 e NFR1.3: perto do banco e dados processados no Brasil |
| Rede | Entrada só por HTTPS pela Vercel. Saída das funções para o pooler e para o Supabase Auth do mesmo ambiente, por TLS. Não há rede privada no plano gratuito, e o acesso ao banco é protegido pela credencial do `app_server` e pelo TLS obrigatório | Sem VPC disponível nos planos gratuitos; NFR4.4 limita o que a credencial alcança |
| Armazenamento | Postgres do Supabase (esquemas `app`, `private` e `auth`); nenhum armazenamento de arquivos na U1 | Toda a fatia é dado relacional |
| Ambientes | Local (Docker com o Supabase local), homologação (`develop`) e produção (`main`), cada um com o seu projeto Supabase e as suas variáveis | `team.md`, Deployment; dois projetos ativos do plano gratuito |
| Infraestrutura como código | Arquivos versionados: configuração do Supabase (`supabase/config.toml` e os modelos de email), migrações em `supabase/migrations/`, configuração da Vercel (`vercel.json`) e o fluxo do GitHub Actions. O que só se faz no painel fica num passo a passo (Q3) | Proporcional a um projeto solo; Terraform foi rejeitado na Q3 |
| Tamanho | Planos gratuitos da Vercel e do Supabase. Não há escolha de tamanho de máquina; os limites a acompanhar estão em `scalability-design.md` | NFR10.4: crescer é trocar de plano |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Postgres do Supabase (homologação) | database | Região `sa-east-1`; RLS forçado no esquema `app`; papéis `app_server` (NOINHERIT, NOBYPASSRLS) e `authenticated`; funções `private.*`; tempo limite de comando de 5 s para `app_server` | Migrações aplicadas pelo CI depois do merge em `develop` |
| Postgres do Supabase (produção) | database | Igual à homologação | Migrações aplicadas pelo CI depois do merge em `main`; backup semanal (`security-design.md`, seção 7) |
| Pooler do Supabase | load-balancer (conexões) | Modo de transação para a aplicação; modo de sessão só para o backup e a CLI | A aplicação nunca usa a conexão direta |
| Supabase Auth (por ambiente) | outro: autenticação | Email e senha com confirmação obrigatória; modelo do email apontando para `/auth/confirmar` com o resumo do token; servidor de email próprio (SMTP); teto de 300 tentativas a cada 5 minutos; renovação de sessão padrão | Configuração versionada em `supabase/config.toml`; o SMTP e as credenciais entram pelo painel |
| Provedor de envio de email | outro: email | SMTP com pelo menos 300 emails por dia; domínio remetente com SPF e DKIM configurados | Escolhido por você no B1 (`security-requirements.md`, NFR7.5) |
| Vercel (projeto único) | cdn e computação | Região de funções `gru1`; cabeçalhos de segurança (`security-design.md`, seção 5) em `vercel.json` ou no próprio Next.js; variáveis por ambiente; publicação automática por push desligada, e as publicações de `develop` (homologação) e `main` (produção) feitas pelo `deliver.yml` depois da migração (`cicd-pipeline.md`) | A URL de homologação é pública e só recebe dados de teste; nenhum dado real entra em homologação |
| DNS | dns | Domínio da Vercel (`*.vercel.app`) no MVP; domínio próprio opcional | Um domínio próprio exigiria registrar o SPF do email nele |
| GitHub | outro: repositório e CI | `develop` e `main` protegidas, exigindo o CI verde e proibindo push direto; ambientes `homologacao` e `producao` com os segredos de cada um | Detalhes em `cicd-pipeline.md` |

## Shared Infrastructure

As unidades U1–U7 rodam na mesma aplicação e no mesmo banco. A U1 cria os recursos, e as unidades seguintes os usam:

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Projeto Vercel e região `gru1` | U1 | U2–U7 | Uma aplicação só; cada unidade é um módulo dela |
| Bancos de homologação e produção | U1 | U2–U7 | Cada componente tem as suas tabelas no esquema `app`, sob RLS; só as migrações mudam o esquema |
| Papel `app_server` e os dois caminhos ao banco | U1 | U2–U7 | Toda unidade usa `withPersonTransaction`; só a U1 define funções `private.*` na fatia |
| Supabase Auth e o servidor de email | U1 | U3 (convites), U7 (Google, recuperação de senha) | A configuração versionada é editada por quem precisar, no próprio pull request |
| Fluxo do CI | U1 | U2–U7 | Toda unidade passa pelo mesmo `npm run verify` |

## Variáveis de ambiente

| Variável | Local | Homologação | Produção | Onde é lida |
|---|---|---|---|---|
| `DATABASE_URL` (pooler, modo de transação, papel `app_server`) | `.env.local` | Vercel | Vercel | Só o servidor |
| `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Vercel | Vercel | Só o servidor (sem o prefixo público do Next.js) |
| `AUTH_ATTEMPT_HMAC_SECRET` | `.env.local` | Vercel | Vercel | Só o servidor |
| `APP_ORIGIN` (domínio da aplicação, para a conferência de origem) | `.env.local` | Vercel | Vercel | Só o servidor |
| `SUPABASE_ACCESS_TOKEN` e `SUPABASE_DB_PASSWORD` (para aplicar migrações, pelo pooler em modo de sessão) | — | Segredo do ambiente `homologacao` no GitHub | Segredo do ambiente `producao` no GitHub | Só a etapa de migração de `deliver.yml` |
| `VERCEL_TOKEN` e o identificador do projeto | — | Segredo do ambiente `homologacao` no GitHub | Segredo do ambiente `producao` no GitHub | Só a etapa de publicação de `deliver.yml` |
| `E2E_TEST_PASSWORD` (conta de teste fixa) | — | Segredo do ambiente `homologacao` no GitHub | — | Só a conferência de `deliver.yml` em homologação |

Os valores de cada ambiente são diferentes, e nenhum é reaproveitado entre ambientes (`logical-components.md`).

**Credencial do dono do banco também no CI (Q2):** como as migrações passam a ser aplicadas pelo CI, a credencial do dono do banco de cada ambiente fica também como segredo do ambiente correspondente no GitHub.
- **Substitui regras anteriores:** esta decisão substitui a linha "Credencial do dono do banco" de `security-design.md` (seção 4) e o item "Script de backup" de `logical-components.md`, que a deixavam só na sua máquina.
- **Na Code Generation:** os documentos de operação seguem esta versão.

Para limitar o alcance:
- **Quem lê o segredo:** os ambientes `homologacao` e `producao` do GitHub só liberam os segredos para jobs que rodam em `develop` e `main`, respectivamente. Um pull request nunca lê esses segredos.
- **Quem pode usar `producao`:** só você pode alterar as regras de proteção e os segredos do ambiente `producao`.
- **Troca da credencial:** ela é trocada se o repositório ou a sua conta do GitHub forem expostos. O passo a passo está em `docs/operacao/segredos.md`.
- **Backup:** continua usando a cópia que fica na sua máquina.
