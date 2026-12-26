# Especificação de infraestrutura — U7 (VR/VA e textos legais)

**Entradas:**
- os desenhos de U7 em `nfr-design/`:
  - `performance-design.md`;
  - `security-design.md`;
  - `scalability-design.md`;
  - `reliability-design.md`;
  - `observability-design.md`;
  - `logical-components.md`;
- `functional-spec.md` de U7;
- `components.md` (Benefits, Ledger, Account) e `contract-summary` (contratos 3, 9, 10, 12, 14 e 15);
- a infraestrutura de U1 a U6 (`construction/u6-savings/infrastructure-design/`);
- `team.md` (Deployment);
- `docs/operacao/ambientes.md`.

U7 não cria serviço, ambiente, variável nem segredo. Ela acrescenta ao banco que já existe:
- duas tabelas;
- duas colunas, em `app.transaction` e em `app.recurring_series`;
- quatro funções novas, uma de exclusão e dois gatilhos;
- duas funções recriadas (`app.ensure_series_month` e `app.my_share_inputs`);
- os índices.

E acrescenta ao app:
- a tela VR/VA (`/vr-va`);
- o campo "Pago com" do gasto;
- o bloco do painel;
- a versão nova da política de privacidade.

## Implantação

| Faceta | Escolha | Por quê |
|---|---|---|
| Computação | As mesmas funções da Vercel em `gru1`. R14 é uma página do servidor do Next.js | Nada novo para operar (NFR4.7) |
| Rede | A mesma: o navegador fala com a Vercel, e a Vercel com o Supabase pela conexão do papel `app_server` | Sem mudança |
| Armazenamento | `app.benefit` e `app.benefit_recharge` no Postgres do Supabase de cada ambiente, em `sa-east-1` | Dados da pessoa no Brasil (NFR4.7) |
| Ambientes | Homologação (`develop`) e produção (`main`), com a migração aplicada pelo `deliver.yml` | `team.md`, Deployment |
| Infraestrutura como código | Uma migração SQL só para a frente, `supabase/migrations/<timestamp>_u7_benefits.sql`, aplicada por `supabase db push`, com o snapshot em `meta/` | O mesmo processo de U1 a U6 (NFR10.14) |
| Dimensionamento | Plano gratuito. Menos de 5 MB por ano para mil pessoas ativas, e no máximo dois benefícios ativos por pessoa | NFR1.71 |

## Serviços de infraestrutura

| Serviço | Papel | Configuração | Observações |
|---|---|---|---|
| Postgres (Supabase) | Banco | <ul><li>Tabelas com RLS forçada.</li><li>Índices: `(person_id, kind)` único parcial; `(person_id, idempotency_key)` único; `(benefit_id, recharged_on desc, id desc)`; e os parciais em `paid_with_benefit_id`.</li><li>Funções SECURITY DEFINER com `search_path` vazio.</li><li>O gatilho `zz_paid_with_benefit_guard` nas duas tabelas do Ledger.</li></ul> | O backup diário do plano e o `scripts/backup.sh` de produção cobrem as tabelas novas sem mudança (`docs/operacao/backup.md`) |
| Vercel | Computação e CDN | Em `gru1`. A página `/vr-va` e o bloco do painel, com revalidação por caminho. `/vr-va` em `PROTECTED_PREFIXES` do `proxy` | Nenhuma variável nova (NFR5.7) |
| Registrador (`src/platform/log/`) | Logs | Rotas `benefits.*`, no mesmo formato JSON | Lidos nos registros da Vercel |

## Infraestrutura compartilhada

| Recurso compartilhado | Unidade dona | Unidades que usam | Limite de acesso |
|---|---|---|---|
| `app.transaction` e `app.recurring_series` (Ledger) | U2 e U3 | U4 a U7 | U7 acrescenta uma coluna em cada e o gatilho. As funções de Benefits só leem essas tabelas; a exceção é `app.archive_benefit`, que solta a marca das séries da própria pessoa (exceção declarada ao contrato 15) |
| `app.ensure_series_month` (contrato 12) | U3 | U7 | Recriada com a cópia de `paid_with_benefit_id`, sem outra mudança |
| `app.my_share_inputs` e o resumo guardado (ADR-012) | U4 (PersonalBalance) | U5, U7 | Recriada com o filtro dos gastos pagos com benefício. A invalidação continua pelo gatilho de U4 |
| `app.policy_acceptance` e o catálogo de textos | Account | Todas | U7 só acrescenta uma versão ao catálogo, e a semente só grava o aceite da conta de teste |
| Registro de eventos `AccountDeleted` (`src/platform/events/registry.ts`) | U1 (Account) | U1 a U7 | U7 entra depois de "Savings (U6)" (NFR3.55) |
| Dublês em memória (`src/testing/in-memory.ts`) | Todos | Todos | U7 acrescenta os benefícios e a marca, sem mudar o que existe (NFR8.12a) |
