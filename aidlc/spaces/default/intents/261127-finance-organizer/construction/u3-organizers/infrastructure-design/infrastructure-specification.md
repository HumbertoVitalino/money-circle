# Especificação de Infraestrutura — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- O desenho NFR da U3: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`.
- `functional-spec.md` da U3, `components` e `contract-summary`.
- A infraestrutura da U1, que continua valendo.

A U3 não cria serviço novo na Vercel nem no Supabase. Ela acrescenta o envio de email pelo servidor e as migrações do banco.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute | As mesmas funções da Vercel em `gru1`; o envio de email roda na função da ação, depois do commit | Sem fila nem agendador (contrato 5); o envio tem prazo de 5 s |
| Rede | Saída SMTP das funções da Vercel para o provedor de email, na porta com TLS que o provedor indicar (normalmente 465 ou 587) | O provedor é escolhido no B1. Você confere que a Vercel permite a porta antes do primeiro merge da U3 em `develop`; a conferência de SMTP da etapa 7 (`cicd-pipeline.md`) prova que a saída funciona |
| Armazenamento | As tabelas e funções novas no mesmo Postgres em `sa-east-1` | NFR6 |
| Ambientes | Local, homologação e produção, como na U1 | — |
| IaC | Migrações em `supabase/migrations/`, aplicadas pelo `deliver.yml` da U1 | Sem configuração manual de banco nova |
| Migração de `membership` | Em quatro passos, na mesma migração: (1) acrescenta `display_name` e `ended_at` aceitando vazio e torna `person_id` opcional; (2) preenche `display_name` das participações ativas a partir do perfil da pessoa; (3) cria um gatilho que, numa inserção sem nome, copia o nome do perfil, para o código anterior continuar funcionando entre a migração e a publicação; (4) só então cria as restrições de `active` e `ended` | Uma participação ativa já existente sem nome violaria a restrição, e a política de inserção da U1 não grava o nome |
| Ambiente local e CI | `supabase/config.jsonc` passa a expor a porta SMTP do capturador local (`smtp_port: 54325`, hoje comentada). `scripts/local-env.mjs` grava `SMTP_HOST=127.0.0.1`, `SMTP_PORT=54325`, `INVITE_FROM` e usuário e senha vazios no `.env.local`. O `.env.example` lista os cinco nomes e o `HEALTH_CHECK_TOKEN`. O CI usa o mesmo Supabase local | Os testes do `npm run verify` enviam ao capturador e leem o email pela API HTTP dele (`LOCAL_MAIL_URL`), com o mesmo auxiliar `tests/support/mail.ts` da U1 |
| Plano alternativo | Se a Vercel não permitir a porta SMTP, o adaptador troca o transporte pela API HTTP do mesmo provedor, sem mudar o resto do desenho | Decidido por você na conferência do B1 |
| Documentação | `docs/operacao/segredos.md`, `docs/operacao/ambientes.md` (seção 6) e a troca de segredo passam a citar as credenciais SMTP na Vercel e o `HEALTH_CHECK_TOKEN`; `docs/operacao/observabilidade.md` ganha a consulta diária de `invitation.email_failed` e do contador de `private.invite_quota` | Entregas da U3 |
| Tamanho | Sem mudança | O volume é pequeno (NFR10) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Provedor de email (SMTP) | Envio dos emails de convite | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `INVITE_FROM` por ambiente na Vercel, sem prefixo público; o mesmo provedor do email de confirmação de conta | Credenciais só no servidor (NFR4.6); cota diária protegida pelo teto da aplicação (BR10.9) |
| Capturador de emails do Supabase local | Envio local e nos testes | O SMTP local do Supabase (Mailpit), habilitado em `supabase/config.jsonc` | Sem senha; nenhum email real sai da máquina |
| Postgres do Supabase | Organizadores, participações, convites e contadores | Migração gerada (colunas, tabela, índices) e migração escrita à mão (políticas, funções, contadores) | Entra no backup da U1 (NFR12.1) |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Provedor de email | U1 (escolha no B1) | U1 (confirmação de conta, pelo Supabase Auth), U3 (convites, pelo servidor) | Credenciais separadas por uso quando o provedor permitir; o teto de convites deixa a maior parte da cota para a confirmação de conta |
| Lista fechada de `withServerCall` | U1 | U3 acrescenta 2 funções | Só o papel `app_server` executa |
