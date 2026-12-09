# Especificação de infraestrutura — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- o desenho não funcional de U5 (`nfr-design/`): `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`;
- `functional-spec.md` de U5 (F1 a F13 e "Mudanças nos contratos");
- `components.md` da inception (Cards, Ledger, IncomeSplit, PersonalBalance, Account e WebApp) e `contract-summary.md` (contratos 2, 6, 10, 12 e 13);
- `bolt-plan.md` (B5, PR 3);
- `team.md` (Way of Working, Testing Posture e Deployment) e `project.md` (dados em São Paulo, RLS em toda tabela, dinheiro em centavos inteiros, nenhum segredo no repositório);
- o que existe hoje: `src/platform/db/client.ts` (o pool), `vercel.json`, `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `scripts/verify.mjs`, `scripts/seed-dashboard-reference.mjs`, `scripts/lighthouse-dashboard.mjs`, `e2e/homologacao/entrega.spec.ts`, as migrações de U3 e U4 (`20261207125423_u3_expense_ownership.sql`, `20261207234217_u4_balance_summary.sql` e seguintes) e `docs/operacao/` (`ambientes.md`, `liberacao.md`, `volta-atras.md`, `backup.md`, `observabilidade.md`).

U5 não muda a infraestrutura de execução. O produto continua na Vercel, com as funções em `gru1`, e nos dois projetos Supabase em `sa-east-1`, com os planos gratuitos. Não há serviço, fila, cache, tarefa agendada, região, plano, variável de ambiente nem segredo novo (NFR1.57, NFR4.5, NFR5.5). O que muda:
- **o banco:** uma migração num arquivo só, que acrescenta três tabelas, quatro colunas em `app.transaction`, índices, funções, gatilhos e políticas, e recria algumas funções com a mesma assinatura (NFR10.10);
- **a entrega:** o trabalho `semear` do `deliver.yml` ganha o "Cartão (referência)" e passa adiante o identificador do cartão; o Lighthouse do `conferir` passa a medir também a fatura (NFR1.52);
- **a verificação:** a etapa de Lighthouse do `npm run verify` passa a medir a fatura do dono e a da convidada.

Esta etapa não teve perguntas: as escolhas de infraestrutura seguem as regras do time e o desenho não funcional. Os pontos que pedem a sua decisão estão no fim deste arquivo.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Modelo de execução | Funções da Vercel (Next.js), sem mudança. R10 (`/cartoes`), R11 (o diálogo de compartilhar) e R12 (`/cartoes/<id>/fatura`, com o mês na rota ou no parâmetro de navegação `< fatura de [mês] >`) são renderizadas a cada pedido, com um `Suspense` por bloco; R12 manda primeiro o cabeçalho (cartão, mês, total e situação). `perfil/cartoes` redireciona para `/cartoes` | NFR1.53, NFR3.42; o mesmo modelo do painel de U4 |
| Rede | Navegador → Vercel (`gru1`) → pooler do Supabase em modo de transação (`sa-east-1`), sem mudança. O esquema `app` continua fora da API de dados do Supabase, então as tabelas novas e a coluna `card_id` só são alcançadas pelo servidor, pela RLS e pelas funções restritas | `security-design.md` (camadas 3 a 6); NFR4.5 |
| Conexões | O pool continua com uma conexão por instância (`max: 1`, `max_pipeline: 1`, `prepare: false`). Uma tela de fatura é uma chamada a `app.card_invoice`; R10 é uma chamada a `app.my_cards` e uma a `app.my_card_invites`. Nas Pendências, `listMyCardInvites` entra no mesmo `Promise.all` de U4, mas, com uma conexão só, as leituras rodam uma depois da outra: os 50 ms de `app.my_card_invites` somam ao tempo das Pendências e precisam caber nos 600 ms de NFR1.37 | NFR1.47, NFR1.48; `performance-design.md` supõe que a leitura "não soma tempo em série", o que não vale com `max: 1` (ver "Pontos para a sua decisão") |
| Armazenamento | `app.card_share` (uma linha por convite), `app.invoice_payment` e `app.invoice_transfer` (alguns por cartão e mês), as colunas `card_id`, `closing_day_used`, `invoice_month` e `counting_month` em `app.transaction`, e os índices novos: `transaction_counting_month_list_idx`, `transaction_card_month_idx`, os três de `card_share` (`card_share_open_uidx`, `card_share_guest_idx`, `card_share_owner_idx`), os dois de `invoice_payment` e os três de `invoice_transfer`. `transaction_organizer_list_idx` (por data) fica, porque o código anterior ainda filtra pela data | NFR1.51, NFR1.57: cerca de 4 bytes por gasto mais um índice do tamanho do índice por data; cabe no plano gratuito |
| Ambientes | Local (Supabase do `npm run db:start`), homologação (`develop`) e produção (`main`), com a mesma estrutura e a mesma migração. Nada de U5 chega a produção antes do fim da fatia 4 | `team.md` (Deployment); Ideação D-07, D-21 |
| Infraestrutura como código | A migração nova `supabase/migrations/<timestamp>_u5_shared_cards.sql` e o snapshot do Drizzle em `supabase/migrations/meta/`; o passo novo de `scripts/seed-dashboard-reference.mjs`; o `semear` e o `conferir` do `.github/workflows/deliver.yml`; `scripts/lighthouse-dashboard.mjs` e a etapa de Lighthouse de `scripts/verify.mjs`. `vercel.json`, `supabase/config.jsonc`, `.env.example` e `ci.yml` não mudam | Não há recurso de nuvem novo para descrever; tudo o que muda está no repositório e passa pelo CI |
| Dimensionamento | Planos gratuitos, sem mudança. A semente de homologação acrescenta um cartão e cerca de 50 compras à conta de teste fixa. Produção não recebe semente | NFR1.52, NFR1.57 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| PostgreSQL do Supabase | database | A migração de U5, num arquivo e numa transação do `supabase db push`, na ordem da tabela "Migração de U5" abaixo. Donos das funções: `postgres`, o papel da migração. Todas as funções novas com `set search_path = ''`, `revoke all ... from public, anon, service_role` e, quando são chamadas pelo cliente, `grant execute ... to authenticated`; as `private.*` sem `grant` a papel cliente | NFR2.29 a NFR2.38, NFR3.41, NFR10.10. Nenhuma coluna que já existe muda de valor: a migração só preenche colunas novas |
| Vercel | compute | Sem variável nova; região `gru1` em `vercel.json`; `git.deploymentEnabled: false` continua (só o `deliver.yml` publica) | NFR4.5, NFR5.5 |
| Supabase Auth | — | Sem mudança | A conta de teste fixa de homologação já existe |
| Brevo (SMTP) | — | Sem mudança | U5 não envia email: o convite aparece em Pendências |
| Barramento de eventos (`src/platform/events/bus.ts`) | in-process | O Cards entra como assinante de `MembershipEnded` e de `AccountDeleted`, na ordem do catálogo (`src/platform/events/registry.ts`, `x-subscribers`) e na ordem fixa do ADR-018 | NFR3.39, NFR3.40; contrato 10. Roda dentro da transação da ação, sem fila |
| GitHub Actions | ci/cd | `ci.yml` sem mudança de forma (o `npm run verify` ganha os testes de U5 e a fatura no Lighthouse); `deliver.yml` muda o `semear` (cartão e saída `card_id`) e o Lighthouse do `conferir` (duas páginas) | Ver `cicd-pipeline.md` |

## Migração de U5

Uma migração só, num arquivo só, como `20261207125423_u3_expense_ownership.sql`: primeiro a parte gerada pelo `drizzle-kit generate`, depois a parte escrita à mão. O `supabase db push` aplica o arquivo numa transação, então uma falha no meio não deixa nada pela metade e a publicação não acontece (NFR10.10).

| Passo | O que faz | Trava e tempo | Origem |
|---|---|---|---|
| 1. Parte gerada pelo Drizzle | Cria `app.card_share`, `app.invoice_payment` e `app.invoice_transfer`, com chaves, CHECKs e índices; acrescenta `card_id`, `closing_day_used`, `invoice_month` e `counting_month` a `app.transaction`, todas anuláveis, com os CHECKs de `entities.md`; cria `transaction_counting_month_list_idx` e `transaction_card_month_idx`. **Única edição à mão da parte gerada:** a linha `ADD COLUMN "counting_month" date NOT NULL` vira `ADD COLUMN "counting_month" date`, com um comentário dizendo por quê. O snapshot do Drizzle continua com `notNull`, o estado depois da migração | `ACCESS EXCLUSIVE` em `app.transaction` desde o `ALTER TABLE` até o fim da transação | NFR1.51, NFR3.41 |
| 2. Parcelas que já existem | `update app.transaction ... from app.installment_purchase` preenche `card_id`, `closing_day_used` e `invoice_month` (mês de `occurred_on`) das parcelas de compras no cartão | Um comando; o gatilho de saldo por comando (`balance_invalidate_update`) roda, mas não marca nada, porque nenhuma coluna que ele compara muda | NFR3.41; contrato 12 |
| 3. `counting_month` | Um `update` só: `coalesce(to_date(invoice_month \|\| '-01', 'YYYY-MM-DD'), date_trunc('month', occurred_on)::date)`; depois `alter column counting_month set not null` | Sem lotes: dentro de uma transação, lotes não liberariam nada antes do fim. O teste de migração mede o tempo sobre o volume de referência e o grava no relatório do CI | NFR1.51, NFR3.41 |
| 4. RLS, privilégios e políticas | RLS ligada e forçada nas três tabelas novas, com as políticas de SELECT de `security-design.md`; `card_select` recriada com `app.is_active_card_guest(id)`; `installment_purchase_insert` recriada sem `c.closing_day = closing_day_used`; `grant update (card_id) on app.transaction to authenticated`; só SELECT para `authenticated` nas tabelas novas | Dentro da mesma transação: não há janela sem política | NFR2.29, NFR2.30, NFR2.32 a NFR2.34 |
| 5. Funções | Novas: `app.invite_to_card`, `app.answer_card_invite`, `app.cancel_card_invite`, `app.end_card_share`, `app.my_cards`, `app.my_card_invites`, `app.my_card_eligible_guests`, `app.card_invoice`, `app.record_invoice_payment`, `app.delete_invoice_payment`, `app.record_invoice_transfer`, `app.delete_invoice_transfer`, `app.cards_on_membership_ended`, `app.cards_on_account_deleted`, `app.is_active_card_guest`, `app.card_closing_day_for`, `app.invoice_month`, `private.card_eligible_guests`, `private.split_cents_by_shares` e `private.month_split_core`. Recriadas com a mesma assinatura e os mesmos privilégios: `app.month_split` (guarda, chamada a `private.month_split_core` e retirada de `leftoverRank`), `app.write_installments` (marca `app.installments_write` e `app.invoice_month`), `private.split_expense_total`, `app.my_share_inputs` e `private.balance_on_transaction` (por `counting_month`, o menor entre `old` e `new`, comparando também as colunas do cartão) | — | NFR2.29 a NFR2.36, NFR2.38, NFR3.35, NFR9.2 |
| 6. Gatilhos, por último | Cria `app.transaction_card_guard` e `app.installment_purchase_card_guard` (SECURITY INVOKER); apaga o gatilho `installment_purchase_card_change`. `app.check_purchase_card_change` e `app.delete_my_cards_on_account_deletion` ficam no banco sem chamador até uma entrega seguinte | Nenhum gatilho novo roda sobre os preenchimentos dos passos 2 e 3 | NFR2.34, NFR3.40, NFR3.41 |

**Tamanho do lock.** Em homologação, `app.transaction` tem alguns milhares de linhas mais as cerca de 10.800 da semente de U4. O lock dura segundos, e um pedido que chega nesse tempo espera, sem erro. Produção nunca foi publicada e não tem dados quando receber U5, junto com as quatro fatias.

## Compatibilidade com o código da publicação anterior

`team.md` exige que toda migração funcione com o código da publicação anterior. A exceção da renda de U1 não vale para U5. O código anterior roda sobre o banco novo em dois momentos: entre `migrar` e `publicar` de cada entrega (minutos), e depois de uma volta atrás pela Vercel. A migração não remove nem renomeia coluna, tabela ou função, e não muda o valor de nenhuma coluna que já existe.

| Mudança no banco | O que o código anterior faz | Efeito |
|---|---|---|
| `counting_month date not null` | Grava gastos sem conhecer a coluna | O passo (7) do gatilho `before insert or update` preenche a coluna antes da checagem de NOT NULL. Nenhuma escrita falha |
| `card_id`, `closing_day_used`, `invoice_month` em `app.transaction` | Não as lê nem as grava | Editar descrição, valor ou categoria mantém os campos do cartão (passo 6); mudar a data recalcula o mês (passo 5) |
| Leitores SQL por `counting_month` (`private.split_expense_total`, `app.my_share_inputs`, `private.balance_on_transaction`) | Chama as mesmas funções, com a mesma assinatura | Para o que já existia, o mês é o mesmo (as parcelas já estão num dia do mês da fatura). Só as compras à vista no cartão lançadas com U5 contam no mês da fatura, e as listas do Ledger do código anterior, que filtram por `occurred_on`, as mostram no mês da data e sem o cartão |
| `app.month_split` recriada | Chama a função | Mesma assinatura, mesma resposta, mesmo teste |
| `app.write_installments` recriada e `installment_purchase_card_guard` | Cria e edita compras parceladas no cartão do dono | O gatilho grava o fechamento que o código anterior já mandava; a política nova aceita o mesmo caso de antes |
| `card_select` recriada (dono ou convidada ativa) | `listMine` filtra por `person_id` | O Perfil do código anterior continua mostrando só os cartões da pessoa. A convidada perde o acesso pela tela, sem perder dados |
| `app.cards_on_membership_ended` | Não chama | Um compartilhamento cujas pessoas deixaram de dividir um organizador continua `active` ou `invited` até a correção (ver `cicd-pipeline.md`, "Volta atrás") |
| `app.cards_on_account_deleted` e as chaves de `card_share` e `invoice_transfer` para `app.user_profile` | Chama `app.delete_my_cards_on_account_deletion`, que continua no banco | O dono que exclui a conta tem os cartões apagados com tudo o que depende deles. **Uma pessoa que aparece como convidada em qualquer `card_share`, ou como quem lançou um repasse, não consegue excluir a conta**: a chave para `app.user_profile` recusa, e a exclusão inteira é desfeita, sem nada pela metade (ver "Pontos para a sua decisão") |

## Implicações de segurança e risco

A regra da fase de operação pede as implicações de segurança de cada mudança e uma avaliação de risco das mudanças de privilégio. Não há papel, rede ou criptografia nova; as mudanças são de privilégio e de política no banco.

| Mudança | Implicação | Risco e contenção |
|---|---|---|
| `card_select` passa a liberar o cartão à convidada `active` | A convidada lê nome, fechamento e arquivado do cartão do dono | Baixo. `app.is_active_card_guest` responde só sobre `auth.uid()` e só com `status = 'active'`; o teste de RLS cobre convite pendente, recusado, encerrado e não membro |
| `grant update (card_id) on app.transaction to authenticated` | O cliente pode pedir a troca do cartão de um gasto | Baixo. O esquema `app` está fora da API de dados, e o gatilho lê o cartão pela RLS de quem chama (42501 sem acesso). `closing_day_used`, `invoice_month` e `counting_month` não ganham UPDATE e são sobrescritos pelo gatilho |
| 16 funções `security definer` novas executáveis por `authenticated` (as 12 do Cards chamadas pelas ações e leituras, as duas reações a eventos, `app.is_active_card_guest` e `app.card_closing_day_for`) | Leem e gravam através dos donos | Médio, contido. Todas acham a pessoa por `auth.uid()`, usam `search_path = ''` e nomes qualificados; o teste do catálogo confere dono, `prosecdef`, `search_path` e privilégios de cada uma |
| `private.month_split_core` sem a guarda de quem chama | Devolve a Divisão com a renda de cada membro | Alto se fosse exposta; contido: esquema `private` sem `usage` para `authenticated`, sem `grant` a papel cliente, chamada só por `app.month_split` e `app.card_invoice`, que nunca devolvem `incomeCents`. O teste do catálogo confere que `anon` e `authenticated` não a executam |
| Gatilhos que confiam em marcas de sessão (`app.installments_write`, `app.account_deleting`) | Uma marca ligada à mão pularia conferências | Baixo. As marcas só valem com `current_user = 'postgres'`; os testes (h) e (j) de NFR2.34 ligam a marca numa sessão comum e esperam a recusa |
| `app.card_closing_day_for` | Revela o dia de fechamento a outro membro do organizador que já tem compra no cartão | Baixo e aceito em `security-design.md`: só o dia, só a membro ativo, só quando o cartão já aparece naquele organizador |
| Saída `card_id` do `semear` no log do GitHub | O identificador do cartão da conta de teste aparece no log da entrega | Nenhum dado pessoal: é a conta de teste fixa de homologação. Nenhuma senha, URL de banco ou cookie sai do trabalho |

## Recursos compartilhados

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| `app.card`, `app.card_share`, `app.invoice_payment`, `app.invoice_transfer` | U5 (Cards; `app.card` vem do Account) | Ledger (uso do cartão), PersonalBalance (convites em Pendências), WebApp | `CardsPortV1`; escrita só pelas funções restritas; leitura pela RLS do dono e da convidada ativa |
| `app.transaction` e os índices (`transaction_organizer_list_idx`, `transaction_counting_month_list_idx`, `transaction_card_month_idx`) | Ledger | Cards (`app.card_invoice`, `app.my_cards`), IncomeSplit (`private.split_expense_total`), PersonalBalance (`app.my_share_inputs`, `private.balance_on_transaction`) | Gatilho do cartão em toda escrita; leitura cruzando donos só por `app.card_invoice` (ADR-013) |
| `app.month_split` e `private.month_split_core` | IncomeSplit | Cards, dentro de `app.card_invoice` | `month_split_core` sem `grant` a papel cliente; a renda nunca sai de `app.card_invoice` |
| `app.balance_month_summary` e `app.balance_dirty_log` | U4 (PersonalBalance) | A invalidação por `counting_month` (U5) e o passo de volta atrás de U5 | Marcas só acrescentadas pelos gatilhos; o resumo é apagado à mão só pelo procedimento de `volta-atras.md` |
| Barramento de eventos e catálogo | Plataforma | Cards como assinante de `MembershipEnded` e `AccountDeleted` | Dentro da transação da ação; uma falha desfaz a ação inteira (NFR3.39, NFR3.40) |
| Registrador (`src/platform/log/logger.ts`) e `private.request_metric` | Plataforma | As rotas de U5 | Lista fechada de rotas e campos (NFR7.22, NFR7.23) |
| A conta de teste fixa de homologação | Plataforma (entrega) | `semear` (cartão de referência), o ponta a ponta e o Lighthouse do `conferir` | Só em homologação; a semente recusa rodar em outro projeto |
| A conexão única de cada instância | Plataforma | Todas as leituras de R10, R12, do painel e das Pendências | Uma leitura por vez |

## Travas

U5 acrescenta escritas curtas, cada uma numa função:
- **convites e compartilhamentos:** o índice único parcial `card_share_open_uidx` decide dois convites ao mesmo tempo (23505); responder, cancelar e encerrar travam a linha de `card_share` com `for update` (NFR3.38);
- **pagamentos e repasses:** `insert ... on conflict (recorded_by_person_id, idempotency_key) do nothing`, sem trava longa (NFR3.37);
- **fim automático:** roda dentro de `app.end_membership`, depois da trava da participação, na ordem de hoje (vínculo, depois perfis, depois `card_share`);
- **exclusão de conta:** `app.cards_on_account_deleted` entra no lugar de `app.delete_my_cards_on_account_deletion`, na mesma posição do ADR-018.

As leituras novas não travam nada. A única trava longa é a da migração, uma vez por ambiente.

## Pontos para a sua decisão

Estes pontos não mudam o que este desenho especifica; eles registram onde o desenho anterior precisa de uma escolha sua:
1. **Exclusão de conta durante uma volta atrás.** Com o código anterior publicado, quem aparece como convidada num `card_share` (inclusive recusado ou encerrado) ou como quem lançou um repasse não consegue excluir a conta, porque a chave para `app.user_profile` não tem ação de exclusão. A exclusão falha inteira, sem nada pela metade, e volta a funcionar quando U5 é publicada de novo. As opções são aceitar isso com uma volta atrás curta, ou pedir à geração de código uma chave `on delete set null` nessas colunas, revendo o CHECK `guest_person_id is not null or status = 'ended'`.
2. **Convites nas Pendências com uma conexão só.** `app.my_card_invites` soma cerca de 50 ms às Pendências. O teste de desempenho das Pendências precisa medir com convites, dentro dos 600 ms de NFR1.37; se não couber, a alternativa de U4 vale (pool com `max: 3`, revendo antes o limite do pooler no plano gratuito).
