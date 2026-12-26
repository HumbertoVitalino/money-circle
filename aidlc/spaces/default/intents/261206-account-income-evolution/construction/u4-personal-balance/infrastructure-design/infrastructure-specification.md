# Especificação de infraestrutura — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- o desenho não funcional de U4: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`;
- `functional-spec.md` de U4;
- `components.md` e `contract-summary` (contratos 1, 2, 3, 4, 5, 11, 15 e 16);
- `bolt-plan.md` (B4);
- `team.md` (Way of Working, Testing Posture e Deployment) e `docs/operacao/ambientes.md`;
- o pool de hoje (`src/platform/db/client.ts`), `.github/workflows/ci.yml`, `.github/workflows/deliver.yml` e `scripts/verify.mjs`.

U4 não muda a infraestrutura de execução. Ela continua na Vercel, com as funções em `gru1`, e nos dois projetos Supabase em `sa-east-1`. O que muda:
- o conteúdo do banco: uma migração que só acrescenta (duas tabelas, uma coluna, funções, gatilhos e um índice) e recria `app.end_membership` com a mesma assinatura;
- a entrega: um trabalho novo no `deliver.yml` que prepara a conta de teste fixa para o Lighthouse;
- a verificação: uma etapa nova no `npm run verify`, o Lighthouse do painel com o volume de referência.

Esta etapa não teve perguntas. Não há serviço, região, plano ou segredo novo, e as escolhas que restaram seguem as regras do time.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções da Vercel (Next.js), sem mudança. O painel é renderizado a cada pedido (`dynamic = 'force-dynamic'`), com um `Suspense` por bloco, e continua no endereço `/inicio`, onde a pessoa chega ao entrar. As Pendências ficam em `/pendencias` | NFR1.40, NFR9.1; o Lighthouse do `deliver.yml` continua medindo `/inicio` |
| Rede | Navegador → Vercel (`gru1`) → pooler do Supabase em modo de transação (`sa-east-1`), sem mudança. O esquema `app` continua fora da API de dados | As funções restritas e a RLS só protegem se nenhum outro caminho chega ao banco (`security-design.md`) |
| Conexões | O pool continua com uma conexão por instância (`max: 1`, `max_pipeline: 1`). As três leituras do saldo rodam em sequência nessa conexão. Se o teste de NFR1.32 passar de 1 s, a primeira alternativa é subir para `max: 3`, revendo antes o limite de clientes do pooler no plano gratuito | `performance-design.md`, decisão NFR10.2 da primeira entrega |
| Armazenamento | `app.starting_wealth` (uma linha por pessoa), `app.membership_exit` (uma linha por saída, com índice `(person_id, organizer_id)`) e a coluna `app.user_profile.welcome_deferred_at` | NFR1.45: o tamanho não muda o uso do plano gratuito de forma perceptível |
| Ambientes | Local (Supabase do `npm run db:start`), homologação (`develop`) e produção (`main`), com a mesma estrutura e a mesma migração | Regra do time; a produção só recebe U4 junto com as quatro fatias |
| Infraestrutura como código | A migração nova em `supabase/migrations/` (`<timestamp>_u4_personal_balance.sql`) e o snapshot do Drizzle; o trabalho `semear` em `.github/workflows/deliver.yml`; a etapa nova em `scripts/verify.mjs`. `supabase/config.jsonc` e `vercel.json` não mudam | Não há recurso novo de nuvem para descrever |
| Dimensionamento | Planos gratuitos, sem mudança. A semente de homologação acrescenta cerca de 10.800 gastos (3 organizadores × 36 meses × 100) à conta de teste fixa, uma vez | Uns poucos MB no banco de homologação; a produção não recebe semente |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| PostgreSQL do Supabase | database | A migração de U4, numa transação só:<br>- cria `app.starting_wealth` e `app.membership_exit`, com RLS ligada e forçada, uma política de SELECT da própria pessoa, só SELECT para `authenticated` e o gatilho de imutabilidade do patrimônio;<br>- acrescenta `welcome_deferred_at` (nula) e o gatilho `user_profile_welcome_once`;<br>- cria `app.set_my_starting_wealth`, `app.defer_my_welcome`, `private.my_membership_windows`, `app.my_share_inputs`, `app.my_month_splits`, `app.my_left_month_splits`, `app.delete_my_starting_wealth_on_account_deletion` e `app.delete_my_membership_exits_on_account_deletion`;<br>- recria `app.end_membership` com a mesma assinatura e os mesmos privilégios | Aplicada pelo `supabase db push` no merge; dono das funções: `postgres`, o papel da migração. Sem dado convertido nem apagado (NFR10.8) |
| Vercel | compute | Sem variável nova; região `gru1` em `vercel.json` | NFR4.4, NFR5.4 |
| Supabase Auth | — | Sem mudança | A conta de teste fixa de homologação já existe |
| Brevo (SMTP) | — | Sem mudança | U4 não envia email |
| GitHub Actions | ci/cd | `ci.yml` sem mudança de forma (roda `npm run verify`, que ganha uma etapa); `deliver.yml` ganha o trabalho `semear`, só em `develop` | Ver `cicd-pipeline.md` |

## Recursos compartilhados

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| `app.starting_wealth` | U4 (PersonalBalance) | A WebApp de U4 a U7, pela porta; U5, U6 e U7 acrescentam campos a ela (contrato 5) | `PersonalBalancePortV1`; escrita só por `app.set_my_starting_wealth`; leitura só da própria pessoa |
| `app.membership_exit` e `private.my_membership_windows` | U4, no Organizers | Ledger (`app.my_share_inputs`) e IncomeSplit (`app.my_left_month_splits`, `app.my_month_splits`) | Escrita só por `app.end_membership` e pela função de exclusão; a função de janelas não é executável por nenhum papel cliente |
| `app.end_membership` | Organizers (U1 desta intenção) | A saída, a remoção e a exclusão de conta | Mesma assinatura; a linha de saída é gravada antes de apagar `person_id`, ao lado da marca `app.membership_end.m<id>` |
| `app.month_split` | IncomeSplit | `app.my_month_splits` (U4) | Chamada por dentro da função de intervalo, que copia só os campos permitidos (NFR2.25) |
| `app.transaction` e os índices `transaction_organizer_list_idx` e os parciais de U3 | Ledger | `app.my_share_inputs`, a lista do mês e as Pendências | Função restrita (somas) ou RLS por membro ativo (lista e Pendências) |
| A conexão única de cada instância | Plataforma | Todas as leituras do painel | Uma leitura por vez; a memória do pedido (`cache()`) evita repetir as do saldo |
| A conta de teste fixa de homologação | Plataforma (entrega) | O ponta a ponta e o Lighthouse do `conferir`, e o `semear` | Só em homologação; a semente recusa rodar em outro projeto |

## Travas

A ordem única de U1 a U3 continua: primeiro o vínculo, depois os perfis. U4 acrescenta duas escritas:
- **a saída:** `app.end_membership` já trava a participação `for update`; a linha de saída é inserida dentro dessa mesma transação, sem trava nova;
- **o patrimônio:** `insert ... on conflict (person_id)` trava só a linha da própria pessoa em `app.starting_wealth`, que nenhuma outra escrita toca.

As leituras novas não travam nada. Por isso U4 não cria ciclo com o congelamento, as escritas de renda ou a confirmação de gastos.
