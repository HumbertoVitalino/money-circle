# Especificação de infraestrutura — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- o desenho não funcional de U1: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`;
- `functional-spec.md` de U1;
- `components.md` (ADR-016 a ADR-018) e `contract-summary` (contratos 1, 11 e 16);
- a resposta Q1 de `infrastructure-design-questions.md`;
- `team.md` (Deployment) e `docs/operacao/ambientes.md`.

U1 não muda a infraestrutura. Tudo o que ela precisa já existe desde a primeira entrega: a Vercel com as funções em `gru1` e dois projetos Supabase em `sa-east-1`, um por ambiente. O que muda é o conteúdo do banco (uma migração) e a conferência da homologação.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções da Vercel (Next.js), sem mudança | NFR1.1 a NFR1.5 são atingidas sem cache nem processamento assíncrono (`performance-design.md`) |
| Rede | Navegador → Vercel (`gru1`) → pooler do Supabase (`sa-east-1`); o esquema `app` não é exposto pela API de dados | NFR2.4: a marca da transação só é segura se nenhum outro caminho chega ao banco |
| Armazenamento | Duas tabelas novas no PostgreSQL de cada ambiente (`app.income_source`, `app.income_source_amount`); a tabela de renda por vínculo sai | NFR3.1, NFR10.1 |
| Ambientes | Local (Supabase do `npm run db:start`), homologação (`develop`) e produção (`main`), com a mesma estrutura | Regra do time; a produção só recebe U1 junto com as quatro fatias |
| Infraestrutura como código | As migrações em `supabase/migrations/` e a configuração em `supabase/config.jsonc` e `vercel.json`, como hoje | Não há recurso novo para descrever |
| Dimensionamento | Planos gratuitos, sem mudança | Escala por pessoa e por organizador (`scalability-design.md`) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| PostgreSQL do Supabase | database | Migração de U1: tabelas de fontes e de valores com RLS forçada e índices (NFR1.6); funções `app.month_split`, `app.freeze_split_on_exit`, `app.delete_organizer_income_split`, `app.end_membership` trocadas; `app.person_month_incomes` nova e interna; checks de `kind` só para gasto | Aplicada pelo `supabase db push` no merge; uma transação só |
| PostgreSQL do Supabase (local e CI) | database | `pg_stat_statements` para o teste de NFR1.7. A extensão vem no Supabase local; o teste a ativa com `create extension if not exists`, liga `pg_stat_statements.track = 'all'` na própria sessão de superusuário e zera com `pg_stat_statements_reset()` antes de medir | Só nos testes; nada muda em homologação nem em produção. A confirmar no plano de código |
| Vercel | compute | Sem variável nova; região `gru1` em `vercel.json` | NFR4.1, NFR5.1 |
| Supabase Auth | — | Sem mudança | Nenhum caminho novo de volta |
| Brevo (SMTP) | — | Sem mudança | U1 não envia email |

## Recursos compartilhados

U1 é a primeira unidade da intenção; as seguintes usam o que ela cria. A tabela vem para registrar quem é dono de quê.

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Tabelas de fontes e de valores | U1 (PersonalIncome) | U2 (ajuste do mês e entrada avulsa), U4 (saldo) | `PersonalIncomePortV1`; a Divisão lê só por `app.person_month_incomes` |
| `app.person_month_incomes` | U1 (PersonalIncome) | IncomeSplit (`app.month_split`, `app.freeze_split_on_exit`) | Interna: nenhum papel tem `execute` |
| A linha do perfil como trava por pessoa | U1 | Toda escrita de fonte e o congelamento | `for no key update`, em ordem de id (ver "Travas") |

## Travas

A revisão do desenho não funcional apontou que `for update` no perfil conflita com as chaves estrangeiras que apontam para ele (vínculo, cartão, organizador), porque elas tomam `for key share`. A trava por pessoa usa `for no key update`, que não conflita com essas chaves. A ordem única das travas fica:

1. o vínculo (como `app.end_membership` e o congelamento já fazem hoje);
2. os perfis das pessoas, em ordem crescente de id.

Nenhum código de U1 trava um vínculo depois de travar um perfil. O plano de código confirma isso com testes de concorrência: congelamento com aceite de convite e com criação de cartão ao mesmo tempo.
