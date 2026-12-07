# Especificação de infraestrutura — U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho não funcional de U3: `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`;
- `functional-spec.md` de U3;
- `components.md` e `contract-summary` (contratos 2, 10, 12 e 16);
- as especificações de infraestrutura de U1 e U2;
- `team.md` (Deployment) e `docs/operacao/ambientes.md`.

U3 não muda a infraestrutura. Ela continua na Vercel, com as funções em `gru1`, e nos dois projetos Supabase em `sa-east-1`. O que muda é o conteúdo do banco: uma migração que acrescenta colunas, índices, funções e gatilhos e converte valores, sem apagar nenhum dado.

Esta etapa não teve perguntas. A migração não apaga dados e a produção ainda não foi publicada, então não há decisão nova sobre backup.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções da Vercel (Next.js), sem mudança | NFR1.19 a NFR1.26 são atingidas sem cache nem processamento assíncrono (`performance-design.md`) |
| Rede | Navegador → Vercel (`gru1`) → pooler do Supabase (`sa-east-1`); o esquema `app` continua fora da API de dados | A RLS, o gatilho e as funções restritas só protegem se nenhum outro caminho chega ao banco |
| Armazenamento | Cinco colunas novas em `app.transaction`, `app.recurring_series` e `app.installment_purchase` (`ownership`, `owner_membership_id`, `confirmation_status`, `confirmation_answered_at`, `confirmation_revision`), com checks e seis índices parciais. `split_mode` continua, mantida pela ponte | NFR1.31, NFR3.16, NFR10.6 |
| Ambientes | Local (Supabase do `npm run db:start`), homologação (`develop`) e produção (`main`), com a mesma estrutura | Regra do time; a produção só recebe U3 junto com as quatro fatias |
| Infraestrutura como código | A migração nova em `supabase/migrations/` (`<timestamp>_u3_expense_ownership.sql`); `supabase/config.jsonc` e `vercel.json` não mudam | Não há recurso novo para descrever |
| Dimensionamento | Planos gratuitos, sem mudança. As colunas novas acrescentam uns 30 bytes por gasto; os índices parciais guardam só as pendências | `scalability-design.md` (NFR1.30) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| PostgreSQL do Supabase | database | A migração de U3, em seis passos (`reliability-design.md`, NFR10.6), faz o seguinte:<br>- cria as colunas, a conversão, os checks, os índices e os três gatilhos;<br>- cria `app.decide_confirmation`, `app.ledger_write_context`, `app.answer_expense_confirmation` e `app.refuse_pending_on_exit`;<br>- recria por `create or replace`, com as mesmas assinaturas e privilégios, `app.ensure_series_month`, `app.write_installments` e `private.split_expense_total`;<br>- acrescenta `grant update (ownership, owner_membership_id)` nas três tabelas | Aplicada pelo `supabase db push` no merge, numa transação só; dono das funções: `postgres`, o papel da migração (NFR2.16) |
| Vercel | compute | Sem variável nova; região `gru1` em `vercel.json` | NFR4.3, NFR5.3 |
| Supabase Auth | — | Sem mudança | — |
| Brevo (SMTP) | — | Sem mudança | U3 não envia email; os avisos de pendência ficam no painel (U4) |

## Recursos compartilhados

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| As colunas de "de quem é" e da confirmação | U3 (Ledger) | U4 (saldo e painel), pela porta; IncomeSplit, pelo filtro de `private.split_expense_total` | `LedgerPortV2` (`getMyShareInputs`, `listMyPendingConfirmations`, `listMyRefusedExpenses`); escrita da situação só pelo gatilho e pelas quatro funções restritas |
| `app.ledger_write_context` e `app.decide_confirmation` | U3 (Ledger) | Os três gatilhos | `execute` só para `authenticated`; a primeira exige participação ativa no organizador pedido |
| `app.membership` | Organizers | O gatilho (`for share` na participação nomeada) e a resposta; a saída (`for update` em `app.end_membership`) | Pela função definer; nenhuma escrita nova |
| A marca `app.membership_end.m<id>` | U1 (Organizers e IncomeSplit) | `app.refuse_pending_on_exit` | Configuração local da transação da saída |

## Travas

A ordem única de U1 e U2 continua: primeiro o vínculo, depois os perfis. U3 só acrescenta travas que começam pelo vínculo:
- **a gravação de gasto:** `for share` na participação nomeada;
- **a resposta:** `for share` na participação nomeada, depois a linha, depois a série ou compra, depois o grupo em ordem de `id`;
- **a saída:** `for update` na participação, que já existe em `app.end_membership`, depois as linhas pendentes.

Nenhuma delas trava perfil. Por isso U3 não cria ciclo com o congelamento nem com as escritas de renda.
