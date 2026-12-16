# Especificação de infraestrutura — U6 (caixinhas)

**Entradas:**
- os desenhos de U6 em `nfr-design/`:
  - `performance-design.md`;
  - `security-design.md`;
  - `scalability-design.md`;
  - `reliability-design.md`;
  - `observability-design.md`;
  - `logical-components.md`;
- `functional-spec.md` de U6;
- `components.md` (Savings) e `contract-summary` (contratos 5, 8 e 10);
- a infraestrutura de U1 a U5 (`construction/u5-shared-cards/infrastructure-design/`);
- `team.md` (Deployment);
- `docs/operacao/ambientes.md`.

U6 não cria serviço, ambiente, variável nem segredo. Ela acrescenta ao banco que já existe:
- duas tabelas;
- quatro funções;
- um gatilho;
- os índices.

E acrescenta ao app:
- a tela Investimentos;
- o bloco do painel.

## Implantação

| Faceta | Escolha | Por quê |
|---|---|---|
| Computação | As mesmas funções da Vercel em `gru1`; R13 é uma página do servidor do Next.js | Nada novo para operar (NFR4.6) |
| Rede | A mesma: o navegador fala com a Vercel, e a Vercel com o Supabase pela conexão do papel `app_server` | Sem mudança |
| Armazenamento | `app.savings_box` e `app.savings_movement` no Postgres do Supabase de cada ambiente, em `sa-east-1` | Dados da pessoa no Brasil (NFR4.6) |
| Ambientes | Homologação (`develop`) e produção (`main`), com a migração aplicada pelo `deliver.yml` | `team.md`, Deployment |
| Infraestrutura como código | Uma migração SQL só para a frente, `supabase/migrations/<timestamp>_u6_savings.sql`, aplicada por `supabase db push` | Mesmo processo de U1 a U5 (NFR10.12) |
| Dimensionamento | Plano gratuito. Estimativa de menos de 25 MB por ano para mil pessoas ativas, e no máximo 100 caixinhas por pessoa | NFR1.63 |

## Serviços de infraestrutura

| Serviço | Papel | Configuração | Observações |
|---|---|---|---|
| Postgres (Supabase) | Banco | Tabelas com RLS forçada; índices `(person_id, month)`, `(box_id, occurred_on desc, id desc)`, `(person_id, idempotency_key)` único e `(person_id, lower(name))` único parcial; funções SECURITY DEFINER com `search_path` vazio | O backup diário do plano e o `scripts/backup.sh` de produção cobrem as tabelas novas sem mudança (`docs/operacao/backup.md`) |
| Vercel | Computação e CDN | `gru1`; páginas `/investimentos` e o bloco do painel, com revalidação por caminho | Nenhuma variável nova (NFR5.6) |
| Registrador (`src/platform/log/`) | Logs | Rotas `savings.*` no mesmo formato JSON | Lidos nos registros da Vercel |

## Infraestrutura compartilhada

| Recurso compartilhado | Unidade dona | Unidades que usam | Limite de acesso |
|---|---|---|---|
| `app.balance_dirty_log` e `app.balance_month_summary` (ADR-012) | U4 (PersonalBalance) | U5, U6 | U6 só acrescenta marcas por `private.invalidate_balance`, de dentro das funções restritas |
| `app.starting_wealth` | U4 | U6 | As funções restritas de U6 leem só a linha de `auth.uid()`, para achar o mês de início |
| Registro de eventos `AccountDeleted` (`src/platform/events/registry.ts`) | U1 (Account) | U1 a U7 | U6 entra depois de "PersonalBalance (U4)" (NFR3.47) |
| Dublês em memória (`src/testing/in-memory.ts`) | Todos | Todos | U6 acrescenta as caixinhas sem mudar o que existe (NFR8.12) |
