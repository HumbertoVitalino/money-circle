# Plano de código — U5 (cartões compartilhados, fatura, pagamento e repasse)

## Summary

- Builds: o módulo Cards (cartões saem do Perfil para o painel, compartilhamento com convite, aceite e fim automático, fatura com a linha somada do que não se vê, pagamento e repasse) e a compra à vista no cartão, que passa a contar no mês da fatura em todo lugar (`counting_month`); a semente e o Lighthouse da fatura na entrega e no `verify`
- Touches: `supabase/migrations/` (uma migração nova), `src/cards/` (módulo novo, com o cartão que sai de `src/account/`), `src/ledger/`, `src/income-split/`, `src/personal-balance/`, `src/account/`, `src/platform/` (esquema, registrador e eventos), `src/testing/in-memory.ts`, `src/ui-kit/` (componentes novos e `QuickAdd`), `src/app/` (`/cartoes`, fatura, painel, Pendências, `perfil/cartoes`), `tests/integration/u5-cards/`, `e2e/u5-cards/`, `e2e/homologacao/entrega.spec.ts`, `scripts/` (semente, Lighthouse, `verify.mjs`, `lighthouse-landed.mjs`), `.github/workflows/deliver.yml`, `docs/operacao/` e `inception/contract-design/contract-summary.md`
- Tests: cerca de 90 de unidade e componente, cerca de 110 de integração contra o Supabase local (equivalências TS e SQL, RLS por papel, gatilhos, migração, desempenho e planos), 6 arquivos ponta a ponta com o axe e o Lighthouse do painel e das duas faturas

**Entradas:**
- o desenho funcional de U5: `functional-spec.md` (F1 a F13, "Mudanças nos contratos", casos de borda), `entities.md` e `rules.md` (BR1.1 a BR8.3, com BR6.1 revisto em 2026-12-09, "A. Inteira para Ana");
- os requisitos não funcionais de U5 (NFR1.47 a NFR1.57, NFR2.29 a NFR2.38, NFR3.34 a NFR3.42, NFR4.5, NFR5.5, NFR7.22 a NFR7.26, NFR8.10, NFR8.11, NFR9.2, NFR10.10 e NFR10.11) e o desenho não funcional, com a resposta Q1 (coluna `counting_month`) e as duas revisões;
- a infraestrutura de U5 (`infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md`), com os seis pontos da revisão (R-01 a R-06), todos tratados neste plano;
- `contract-summary` (contratos 2, 6, 10, 12 e 13), `unit-of-work.md` (U5), `components.md` (Cards, Ledger, IncomeSplit, PersonalBalance, Account, WebApp) e `requirements.md` (FR6, FR7.3, FR8.6, FR8.8, FR10 a FR13 e FR17);
- o Testing Contract do time: test-after, estratégia Standard e piso de 80% de linhas.

**Branch:** `feature/slice-2-shared-cards`, já atualizada com `develop` (inclui os ajustes rápidos de homologação). U5 é a fatia 2 inteira e entra em `develop` num pull request só, ao fim da fatia (`team.md`).

**Rastreabilidade das histórias:**
- **US4.1:** cartões no painel, cadastro, arquivar e restaurar (Steps 6, 10, 14, 16);
- **US4.2:** convite, aceite, recusa, cancelamento, parar e sair, fim automático (Steps 3, 6, 10, 14, 16);
- **US4.3:** compra à vista e parcelada no cartão, mês da fatura (Steps 3, 6, 8, 10, 16);
- **US4.4:** fatura com itens visíveis e linha somada (Steps 3, 6, 8, 10, 16);
- **US4.5:** pagamento e situação (Steps 3, 6, 10, 16);
- **US4.6:** parte da convidada e repasse (Steps 3, 8, 10, 16);
- **US7.1** (parte de U5): RLS e nada do outro vaza, exportação com a coluna "Cartão" (Steps 3, 10);
- **US7.2** (parte de U5): exclusão de conta e fim dos compartilhamentos (Steps 3, 10).

## Decisões do plano

- **A URL da fatura é `/cartoes/<cardId>/fatura?mes=AAAA-MM`** (revisão de infraestrutura R-02). É o mesmo parâmetro `mes` que `/resumo` já usa. Sem `mes`, a fatura é a do mês atual; um `mes` malformado leva ao mês atual. A página escreve o mês da fatura num elemento com `data-testid="invoice-month"` e o valor `AAAA-MM` em `data-month`, que a conferência do Lighthouse lê (Step 19).
- **O registro rápido abre sempre sem cartão escolhido** (R-03). A lista de cartões começa em "Sem cartão", também numa compra à vista, e `e2e/homologacao/entrega.spec.ts` passa a conferir isso antes de gravar os R$ 50,00 (Step 18).
- **A conferência de página do Lighthouse é um script próprio, `scripts/lighthouse-landed.mjs`** (R-01). Ele recebe os caminhos pedidos, lê os `lhr-*.json` de `.lighthouseci/`, liga cada relatório à página pelo caminho de `requestedUrl`, exige 3 medidas por página, falha quando o caminho de `finalDisplayedUrl` difere do pedido (por exemplo, uma volta para `/entrar`) e, na fatura, quando `mes` difere do pedido. Depois apaga `settings.extraHeaders` de cada `lhr-*.json` e os `lhr-*.html`, como `lighthouse-dashboard.mjs` já faz, para que o cookie de sessão nunca fique nos relatórios. `lighthouse-dashboard.mjs` passa a usar o mesmo script.
- **O teste de migração tem teto** (R-06): sobre o volume de referência de U4 mais o de U5, a migração de U5 precisa terminar em até 30 s, e o tempo vai para o relatório do CI. Acima disso, o teste falha.
- **Conferência de compartilhamentos e volta atrás** (R-04, R-05): a consulta de leitura e a migração de correção vão prontas para copiar em `volta-atras.md` e `liberacao.md` (Step 20). A volta do código em homologação é refazer `vercel alias set <publicação anterior> <host de APP_ORIGIN>`, como o `deliver.yml` faz ao publicar; em produção, Instant Rollback. Os dois passos terminam conferindo `/api/saude`.
- **Exclusão de conta durante uma volta atrás** (ponto 1 da infraestrutura): fica como o desenho aprovado, sem chave `on delete set null` nas colunas de pessoa de `card_share` e `invoice_transfer`. Com o código anterior no ar, quem é ou foi convidada não consegue excluir a conta, sem deixar nada pela metade, até U5 voltar ao ar. Isso está em `volta-atras.md` e é mais um motivo para uma volta atrás curta. Se você preferir a chave `on delete set null`, diga ao aprovar: o Step 3 muda o CHECK `guest_person_id is not null or status = 'ended'` e acrescenta a chave.
- **Dois portões de desempenho antes das telas** (Step 13), como o portão de B4:
  - a fatura com 600 compras acima de 1 s faz a paginação de `scalability-design.md` entrar antes das telas;
  - as Pendências com convites acima de 600 ms (NFR1.37), com o pool de uma conexão, param o trabalho e trazem os números para você antes de subir o pool para `max: 3`.
- **A fatura que não fecha** sai como `invoice.read` com `unexpected` e uma linha própria de nível `error` com a rota `invoice.sum_mismatch`, `cardId` e `month`, no padrão de `balance.sum_mismatch` de U4. Os resultados usam a grafia que o registrador já grava (`VALIDATION`, `NOT_FOUND`, `CONFLICT`, `unexpected`).
- **O que sai do Account fica sem uso, não é apagado no banco**: `app.check_purchase_card_change` e `app.delete_my_cards_on_account_deletion` continuam no banco sem chamador até uma entrega seguinte (NFR10.10). No TypeScript, `manage-cards.ts`, `domain/card.ts`, `card-repository.ts` e `AccountPortV1.getCardClosingDay` saem do Account e o cartão passa para o Cards.

## Passos

### Base

- [x] **Step 1. Contratos.** Atualizar `inception/contract-design/contract-summary.md` com o que o desenho de U5 decidiu, e criar ou atualizar os cabeçalhos dos arquivos de porta:
  - **contrato 6 (`CardsPortV1`, `src/cards/contracts/cards-port.v1.ts`, novo):** `listMyCards`, `listMyCardInvites` (`CardInviteV1 { cardId, cardName, ownerLabel }`), `createCard`, `updateCard`, `archiveCard`, `restoreCard`, `listEligibleGuests`, `inviteToCard`, `answerCardInvite`, `cancelInvite`, `endCardShare`, `getInvoice`, `recordPayment`, `deletePayment`, `recordTransfer`, `deleteTransfer`, `canUseCard`, `getClosingDay`. `InvoiceV1` com `payments[]`, `transfers[]`, `guestSharePartial`, `waitingOrganizers[]`, `canRecordPayment` e os campos de BR4.6 em `visibleItems`. `CardV1.share.status` só `invited | active | ended` (functional-spec, "Mudanças nos contratos").
  - **contrato 2 (`LedgerPortV2`):** `card` também nas compras à vista; `ShareInputV2.month` é o mês da fatura nas compras com cartão.
  - **contrato 12:** `card_id`, `closing_day_used`, `invoice_month` e `counting_month` em `app.transaction`, com os CHECKs de `entities.md`.
  - **contrato 13 (`app.card_invoice`):** a lista fechada de chaves de `security-design.md` (NFR2.31).
  - **contrato 10:** os assinantes do Cards em `MembershipEnded` e `AccountDeleted`.
  - **Account:** sai `getCardClosingDay` do `AccountPortV1`.
- [x] **Step 2. Conferir o executor de testes.** Antes do primeiro teste, rodar o comando de prontidão de `unit-test-instructions.md`. Ele deve terminar sem testes encontrados, o que confirma que o Vitest e o Supabase local estão prontos. Se a pasta nova não for incluída, ajustar só os padrões de arquivo, nunca o piso.

### Banco (camada de dados)

- [x] **Step 3. Migração `supabase/migrations/<horário>_u5_shared_cards.sql`**, num arquivo e numa transação (NFR10.10), na ordem de `infrastructure-specification.md`:
  1. **Parte gerada pelo Drizzle** (Step 4), com uma única edição à mão: a linha `ADD COLUMN "counting_month" date NOT NULL` vira `ADD COLUMN "counting_month" date`, com um comentário dizendo por quê (Q1, NFR1.51).
     - **Tabela `app.card_share`** (entities.md `CardShare`; BR2.1 a BR2.6; NFR2.29): `id uuid primary key default gen_random_uuid()`; `card_id uuid not null references app.card(id) on delete cascade`; `owner_person_id uuid not null references app.user_profile(person_id)` (para a política usar só as próprias colunas, NFR2.30); `guest_person_id uuid null references app.user_profile(person_id)` (anulável para a exclusão de conta, BR8.2); `status text not null default 'invited'` com CHECK em `invited`, `active`, `refused`, `cancelled`, `ended`; `end_reason text null` com CHECK em `owner-stopped`, `guest-left`, `no-shared-organizer`, `account-deleted`; `invited_at timestamptz not null default now()`, `answered_at` e `ended_at timestamptz null`; CHECKs `(status = 'ended') = (end_reason is not null and ended_at is not null)`, `guest_person_id is distinct from owner_person_id` e `guest_person_id is not null or status = 'ended'`; índices `card_share_open_uidx unique (card_id) where status in ('invited','active')` (BR2.2, NFR3.38), `card_share_guest_idx (guest_person_id, status)` e `card_share_owner_idx (owner_person_id, status)` (NFR1.55).
     - **Tabela `app.invoice_payment`** (entities.md `InvoicePayment`; BR5.1 a BR5.4; NFR2.32): `id`; `card_id uuid not null references app.card(id) on delete cascade`; `invoice_month text not null` com CHECK `^[0-9]{4}-(0[1-9]|1[0-2])$`; `amount_cents bigint not null check (amount_cents between 1 and 9999999999)`; `paid_on date not null`; `recorded_by_person_id uuid not null references app.user_profile(person_id)`; `idempotency_key uuid not null` (NFR3.37); `created_at timestamptz not null default now()`; índices `unique (recorded_by_person_id, idempotency_key)` e `(card_id, invoice_month)`.
     - **Tabela `app.invoice_transfer`** (entities.md `InvoiceTransfer`; BR6.3 a BR6.6; NFR2.33): as colunas de `invoice_payment`, com `transferred_on` no lugar de `paid_on`, `recorded_by_person_id` anulável (exclusão de conta) e `guest_person_id uuid null references app.user_profile(person_id)`; os mesmos índices, mais `(card_id, invoice_month, guest_person_id)`.
     - **Colunas em `app.transaction`** (contrato 12; BR3.3, BR3.4, BR3.6; Q1): `card_id uuid null references app.card(id) on delete set null`, `closing_day_used integer null` (CHECK 1 a 31), `invoice_month text null` (CHECK do formato) e `counting_month date` (anulável só nesta parte); CHECKs `(closing_day_used is null) = (invoice_month is null)` e `card_id is null or closing_day_used is not null`.
     - **Índices** (NFR1.47, NFR1.51, NFR1.54): `transaction_counting_month_list_idx (organizer_id, counting_month, occurred_on desc, created_at desc, id desc)` e `transaction_card_month_idx (card_id, invoice_month) where card_id is not null`. `transaction_organizer_list_idx` fica.
  2. **Parcelas que já existem** (NFR3.41): `update app.transaction ... from app.installment_purchase` com `card_id`, `closing_day_used` e `invoice_month` = mês de `occurred_on`.
  3. **`counting_month`**: um `update` só com `coalesce(to_date(invoice_month || '-01', 'YYYY-MM-DD'), date_trunc('month', occurred_on)::date)`, depois `set not null`.
  4. **RLS, políticas e privilégios** (NFR2.29, NFR2.30, NFR2.32 a NFR2.34): RLS ligada e forçada nas três tabelas, com as políticas de SELECT de `security-design.md`; `revoke all` e só `select` para `authenticated`; `card_select` recriada com `app.is_active_card_guest(id)`; `installment_purchase_insert` recriada sem `c.closing_day = closing_day_used`; `grant update (card_id) on app.transaction to authenticated`.
  5. **Funções novas**, todas `security definer`, `set search_path = ''`, dono `postgres`, `revoke all ... from public, anon, service_role` e, quando o cliente chama, `grant execute ... to authenticated`: `app.is_active_card_guest`, `app.card_closing_day_for`, `app.invoice_month` (`immutable`, `language sql`), `app.invite_to_card`, `app.answer_card_invite`, `app.cancel_card_invite`, `app.end_card_share`, `app.my_cards`, `app.my_card_invites`, `app.my_card_eligible_guests`, `app.card_invoice` (com a conferência P0003), `app.record_invoice_payment`, `app.delete_invoice_payment`, `app.record_invoice_transfer`, `app.delete_invoice_transfer`, `app.cards_on_membership_ended`, `app.cards_on_account_deleted`; e, sem `grant` a papel cliente, `private.card_eligible_guests`, `private.split_cents_by_shares` e `private.month_split_core`.
  6. **Funções recriadas** com a mesma assinatura e os mesmos privilégios: `app.month_split` (guarda, `private.month_split_core` e retirada de `leftoverRank`), `app.write_installments` (marca `app.installments_write`, também no `exception`, e `app.invoice_month`), `private.split_expense_total`, `app.my_share_inputs` e `private.balance_on_transaction` (por `counting_month`, o menor entre `old` e `new`, comparando também as colunas do cartão; NFR9.2); a ordem do ADR-018 passa a chamar `app.cards_on_account_deleted` no lugar de `app.delete_my_cards_on_account_deletion`.
  7. **Gatilhos, por último**: `app.transaction_card_guard` e `app.installment_purchase_card_guard` (SECURITY INVOKER, os passos (1) a (7) e (1) a (5) de NFR2.34); apagar o gatilho `installment_purchase_card_change`.
- [x] **Step 4. Esquema Drizzle.** Em `src/platform/db/schema.ts`: `cardShare`, `invoicePayment`, `invoiceTransfer`, as colunas `cardId`, `closingDayUsed`, `invoiceMonth` e `countingMonth` (`.notNull()`, o estado final) de `transaction` e os índices. Gerar com `npm run db:generate`, fazer a edição à mão do Step 3.1 e conferir o snapshot de `supabase/migrations/meta`.
- [x] **Step 5. Testes do banco (depois dos Steps 3 e 4).** Em `tests/integration/u5-cards/`:
  - `shares.test.ts`: convite só a quem divide um organizador, um aberto por cartão com dois convites ao mesmo tempo, aceitar, recusar, cancelar, parar, sair, estados finais que não mudam, respostas ao mesmo tempo com uma só vencendo (BR2.1 a BR2.5; NFR2.29, NFR3.38);
  - `invites.test.ts`: os testes (a) a (e) de `app.my_card_invites` (NFR2.29);
  - `rls.test.ts`: `card` pelo dono, pela convidada ativa e por convite pendente, recusado, encerrado e não membro; as três tabelas novas por papel; nenhum ciclo de políticas (NFR2.30, NFR2.32, NFR2.33);
  - `card-guard.test.ts`: os testes (a) a (j) de NFR2.34 (uso do cartão, arquivado, mudança de data por outro membro, tirar o cartão, exclusão de conta do dono, marcas ligadas à mão, regeneração das parcelas);
  - `invoice.test.ts`: dono, convidada ativa, convite pendente, encerrado e não membro; nenhuma coluna do não visível sai na resposta, inclusive em `waitingOrganizers`; a lista fechada de chaves; a invariante do total; mês malformado (BR4.1 a BR4.6; NFR2.31, NFR3.34);
  - `guest-share.test.ts`: os testes (a), (c) e (d) de NFR3.35 (equivalência com `share_cents` de U4 em mês aberto, congelado, `no-split` e com centavos que sobram; a regra do organizador sem o dono; AC4.6.1 e R12), a troca de convidada e a saída antes do mês da fatura (BR3.5, BR6.1, BR6.2, BR6.4);
  - `payments.test.ts` e `transfers.test.ts`: só o dono paga, os dois repassam, apagar só o próprio, data futura, idempotência com e sem conteúdo igual, `over_cents` (BR5.1 a BR5.3, BR6.3 a BR6.6; NFR3.36, NFR3.37);
  - `auto-end.test.ts`: saída, remoção e exclusão de conta encerram e cancelam; dois organizadores em comum; falha forçada que desfaz a saída inteira (BR2.6; NFR2.35, NFR3.39);
  - `deletion.test.ts`: a ordem do ADR-018 com `app.cards_on_account_deleted`, fora da exclusão dá 42501, falha forçada que desfaz tudo, compras de outras pessoas no cartão apagado mantêm o mês (BR3.6, BR8.2; NFR3.40);
  - `month-readers.test.ts`: uma compra à vista depois do fechamento conta no mês seguinte na Divisão, em `app.my_share_inputs` e na invalidação do saldo; pagamento e repasse não mudam o saldo (BR3.4, BR7.1, BR7.2; NFR9.2);
  - `invoice-month.test.ts`: `app.invoice_month` contra `firstInstallmentMonth` em todos os dias de 2026 a 2028 com fechamentos 1, 15, 28, 29, 30 e 31 (NFR8.10);
  - `privileges.test.ts`: o catálogo das funções novas e recriadas (dono, `prosecdef`, `search_path`, `EXECUTE` por papel, `private.*` sem `anon` e `authenticated`), privilégios de tabela e de coluna, `relforcerowsecurity` (NFR2.29 a NFR2.36);
  - `migration.test.ts`: aplica as migrações até U4, grava compras parceladas no cartão e dados de U4, aplica U5 e compara saldo, Divisão e totais mês a mês; roda os testes de saída de U1 a U4 sobre o banco migrado; mede o tempo da migração sobre o volume de referência, grava no relatório e falha acima de 30 s (NFR3.41, NFR10.10; R-06).

### Acesso a dados

- [x] **Step 6. Repositórios.**
  - `src/cards/infrastructure/card-repository.ts` (movido de `src/account/infrastructure/`): criar, mudar nome e fechamento, arquivar e restaurar sob a RLS do dono; `myCards` por `app.my_cards`; `canUseCard` e `getClosingDay` pela RLS (NFR2.38).
  - `src/cards/infrastructure/card-share-repository.ts`: as quatro funções de convite, `myCardInvites` e `myEligibleGuests`.
  - `src/cards/infrastructure/invoice-repository.ts`: `app.card_invoice` com parser fechado da resposta (as chaves de NFR2.31), centavos por `centsFromDb`.
  - `src/cards/infrastructure/invoice-record-repository.ts`: as quatro funções de pagamento e repasse.
  - `src/cards/infrastructure/cards-errors.ts`: o mapa de SQLSTATE de NFR7.25.
  - `src/ledger/infrastructure/transaction-repository.ts`: gravar e ler `card_id` também na compra à vista; os leitores de mês (totais, categorias, lista do mês, `listMyMonthExpenses`) por `counting_month`, a ordem dentro do mês pela data; `exportTransactions` com a coluna "Cartão" (NFR2.37).
  - `src/ledger/infrastructure/installment-purchase-repository.ts`: sem enviar `closing_day_used`, que o gatilho grava.
- [x] **Step 7. Testes dos repositórios (depois do Step 6).** `tests/integration/u5-cards/repositories.test.ts`: cada leitura e gravação com a sessão de cada pessoa, o mapa de erros e o parser recusando resposta fora do formato.

### Regras de negócio

- [x] **Step 8. Domínio.**
  - `src/cards/domain/card.ts` (movido de `src/account/domain/`): nome e fechamento (BR1.2).
  - `src/cards/domain/invoice-month.ts`: `invoiceMonth(date, closingDay)`, que reaproveita `firstInstallmentMonth` (BR3.3).
  - `src/cards/domain/invoice.ts`: monta `InvoiceV1`, confere a invariante (`invoice.sum_mismatch`), situação, "falta pagar" e "falta repassar" com `max(0, …)`, avisos a partir de `over_cents` (BR4.5, BR5.2, BR6.4, BR6.5; NFR3.34, NFR3.36).
  - `src/cards/domain/guest-share.ts`: `splitByShares` sobre `distribute` e o cálculo da parte da convidada na ordem de NFR2.31 (Pessoal, organizador sem o dono, regra de `my_share_inputs`), usado pelos dublês (BR6.1, BR6.2; NFR3.35).
  - `src/cards/domain/card-share.ts`: estados e transições de BR2.3 a BR2.5, e o que cada um vê (`CardV1.share.status`).
  - `src/ledger/domain/transaction-rules.ts`: cartão na compra à vista e `countingMonth`.
  - `eslint.config.mjs`: `no-restricted-globals` (`parseFloat`) e `no-restricted-properties` (`toFixed`) também em `src/cards/**`.
- [x] **Step 9. Testes do domínio (depois do Step 8).** Vitest, ao lado de cada arquivo: o mês da fatura com fechamento 31 em fevereiro, último dia e virada do ano; `splitByShares` com os exemplos de NFR3.35 (100 e 200, 1 para 1 para 1) e 200 casos gerados com semente fixa; cada regra de BR6.1 com os exemplos de `rules.md`; a invariante; os estados do compartilhamento.

### Casos de uso e portas

- [x] **Step 10. Portas e casos de uso.**
  - `src/cards/application/`: a implementação de `CardsPortV1` (Step 1), validando com zod e domínio e devolvendo NOT_FOUND para o que não é da pessoa; `on-membership-ended.ts` e `on-account-deleted.ts` (NFR3.39, NFR3.40).
  - `src/ledger/`: `recordTransaction` e `editTransaction` aceitam o cartão na compra à vista e chamam `CardsPortV1.canUseCard` e `getClosingDay` (no lugar de `AccountPortV1.getCardClosingDay`) para a prévia e a validação.
  - `src/account/`: saem `manage-cards.ts`, `getCardClosingDay` e a parte de cartões de `on-account-deleted.ts`.
  - `src/personal-balance/` e `src/app/_server/personal-balance-use-cases.ts`: `loadPendingFor` acrescenta `listMyCardInvites` ao mesmo `Promise.all`; `PendingData.cardInvites`; `loadPendingBlock` conta os convites.
  - `src/platform/events/registry.ts` e `catalog.asyncapi.yaml`: o Cards assina `MembershipEnded` e `AccountDeleted`, na ordem do ADR-018 (contrato 10).
  - `src/app/_server/`: `card-use-cases.ts` e a montagem das dependências do Cards em `use-cases.ts`.
- [x] **Step 11. Registrador.** Em `src/platform/log/logger.ts`: os prefixos `card_share`, `invoice`, `invoice_payment` e `invoice_transfer` na lista de rotas, os códigos de NFR7.23 (`card.update` no lugar de `card.rename`) e os campos `cardId`, `month`, `accepted`, `replayed` e `endReason`, cada um com a sua validação em `sanitizeLogEntry` (NFR7.22, NFR7.23).
- [x] **Step 12. Dublês em memória.** Em `src/testing/in-memory.ts`: `cardShares`, `invoicePayments` e `invoiceTransfers`; os campos novos de `transaction` com os passos do gatilho na mesma ordem; as funções do Cards, incluindo `myCardInvites`; `cardInvoice` montada pelo domínio; os leitores de mês por `countingMonth` (NFR8.11; `team.md`).
- [x] **Step 13. Testes dos casos de uso, da plataforma, das equivalências e do desempenho (depois dos Steps 10 a 12).**
  - Vitest, com os dublês: cada caso de uso com o caminho feliz e dois casos de erro; `listMyCards` faz uma chamada por lista (NFR1.48); a ordem dos assinantes; o registrador com os códigos e campos novos e nada de valor ou nome (NFR7.22).
  - `tests/integration/u5-cards/equivalence.test.ts`: `splitByShares` contra `private.split_cents_by_shares` (NFR3.35 (b)); as mesmas cenas no Supabase local e nos dublês, com compras à vista no cartão, e a equivalência do saldo de U4 com elas (NFR8.8, NFR8.11).
  - `tests/integration/u5-cards/performance.test.ts` e `plans.test.ts`, com o gerador `tests/integration/u5-cards/reference-volume.sql` sobre o de U4 (um cartão de referência com fechamento 25 e até 300 compras no mês, uma convidada ativa e 1.000 cartões de fundo): NFR1.47 a NFR1.51, NFR1.54 a NFR1.56, e as Pendências com convites dentro de NFR1.37.
  - **Portões antes das telas:** a fatura com 600 compras acima de 1 s faz a paginação entrar primeiro; as Pendências com convites acima de 600 ms param o trabalho e trazem os números para você.

### Servidor (ações e páginas)

- [x] **Step 14. Ações e leituras do servidor.**
  - `src/app/(app)/cartoes/actions.ts` (novo): `createCard`, `updateCard`, `archiveCard`, `restoreCard`, `inviteToCard`, `answerCardInvite`, `cancelCardInvite`, `endCardShare`, `recordInvoicePayment`, `deleteInvoicePayment`, `recordInvoiceTransfer` e `deleteInvoiceTransfer`, pelo mesmo `handle(route, schema, run)` com `isSameOrigin`; valores em reais convertidos por `parseBrlToCents`; nenhuma ação recebe identificador de pessoa, só a convidada no convite.
  - `src/app/(app)/perfil/cartoes/`: a página passa a redirecionar para `/cartoes`; `actions.ts` sai.
  - `src/app/(app)/ledger-actions.ts`: o cartão na compra à vista; as ações que mexem em compra no cartão revalidam o painel, como hoje.
  - `src/app/(app)/pendencias/`: [Aceitar] e [Recusar] chamam `answerCardInvite`.
- [x] **Step 15. Testes do servidor (depois do Step 14).** Vitest para cada ação (origem, validação, mapa de erros, campos do registrador) e `tests/integration/u5-cards/server.test.ts` para o caminho da ação ao banco com duas contas.

### Telas

- [x] **Step 16. Telas e componentes** (com `data-testid` em todo elemento interativo):
  - **R10 `/cartoes`** (`src/app/(app)/cartoes/page.tsx`, `loading.tsx`, `error.tsx`): cartões próprios com "(seu)" e "compartilhado com [nome]", os de outra pessoa com "(de [nome])", os arquivados recolhidos, os convites recebidos no topo; cada cartão com a fatura do mês atual e a situação (F1 a F3).
  - **R11** `src/ui-kit/CardShareDialog/`: a lista de quem divide um organizador com o dono, com o nome do organizador, convite enviado com [Cancelar convite], [Parar de compartilhar] e "Sair do cartão" com `ConfirmDialog` (F4, F6).
  - **R12 `/cartoes/[cardId]/fatura`** (`page.tsx`, `error.tsx` próprio com [Tentar de novo]): `< fatura de [mês] >` com `?mes=AAAA-MM`; o cabeçalho (cartão, mês, total, situação, pago e falta pagar) chega antes da lista, num `Suspense` interno (NFR1.53); a parte da convidada, repassado e falta repassar; as compras visíveis agrupadas por organizador, com "de quem é" e confirmação; a linha "Pessoal de [nome] (somado)"; "Parte parcial: ..."; pagamentos e repasses com apagar o próprio; o histórico de repasses só para o dono (F10 a F12). Componentes `src/ui-kit/InvoiceSummary/`, `src/ui-kit/InvoiceItems/` e `src/ui-kit/InvoiceRecordForm/` (pagamento e repasse, com a chave de idempotência gerada ao abrir, o botão desabilitado no envio e os avisos de BR5.2 e BR6.5).
  - **Painel:** o bloco "Cartões" com o seu `Suspense` e o seu `BlockErrorBoundary` (NFR3.42); `src/ui-kit/CardList/`.
  - **Pendências:** "[ownerLabel] convidou você para o cartão [cardName]" com [Aceitar] e [Recusar], em `PendingList`.
  - **Registro rápido (R9)** em `src/ui-kit/QuickAdd/`: a lista de cartões também na compra à vista, com os próprios e os compartilhados não arquivados, começando sempre em "Sem cartão" (R-03); a prévia do mês da fatura.
  - `CardDialog` sai do Perfil e passa a ser aberto em `/cartoes`.
- [x] **Step 17. Testes das telas (depois do Step 16).** Vitest com Testing Library: R12 e o bloco "Cartões" que falham sozinhos (NFR3.42); o cabeçalho antes da lista; a visão do dono e a da convidada (sem [Registrar pagamento]); os avisos; o registro rápido abrindo sem cartão; os convites em Pendências.
- [x] **Step 18. Ponta a ponta (depois do Step 17).** Em `e2e/u5-cards/`, com duas contas e o axe: `cards.spec.ts` (criar, mudar, arquivar, restaurar), `share.spec.ts` (convidar, aceitar em Pendências, recusar, cancelar, sair), `purchase.spec.ts` (à vista e parcelado no cartão, compra depois do fechamento no mês seguinte), `invoice.spec.ts` (a fatura dos dois lados com a linha somada), `records.spec.ts` (pagamento e repasse, o saldo que não muda) e `auto-end.spec.ts` (a convidada sai do organizador comum). Ajustar os testes que hoje abrem Perfil > Cartões (procurar `perfil/cartoes` em `e2e/` e `src/`) e acrescentar a `e2e/homologacao/entrega.spec.ts` a conferência de que o registro rápido abre sem cartão.

### Entrega, operação e verificação

- [x] **Step 19. Semente, Lighthouse e entrega** (NFR1.52, NFR5.5; R-01, R-02):
  - `scripts/lighthouse-landed.mjs` (novo), como em "Decisões do plano", com testes em `scripts/lighthouse-landed.test.mjs` (página certa, volta para `/entrar`, mês errado, menos de 3 medidas, cookie apagado);
  - `scripts/lighthouse-dashboard.mjs`: recebe a lista de páginas, monta o volume de U5 por `tests/integration/u5-cards/reference-volume.sql`, entra com as duas contas e mede `/painel`, a fatura do dono e a da convidada, usando `lighthouse-landed.mjs`; `scripts/verify.mjs`: a etapa passa a se chamar "painel e fatura (Lighthouse)";
  - `scripts/seed-dashboard-reference.mjs`: o passo idempotente do "Cartão (referência)" de `cicd-pipeline.md` (fechamento 25, cerca de 50 compras à vista até ontem, mês por `app.invoice_month(ontem, 25)`, conferência do `invoice_month` gravado) e `card_id` e `invoice_month` em `$GITHUB_OUTPUT`;
  - `.github/workflows/deliver.yml`: `outputs` do `semear`; o passo de Lighthouse do `conferir` mede `/painel` e `/cartoes/$CARD_ID/fatura?mes=$INVOICE_MONTH` numa coleta só, roda `lighthouse-landed.mjs` antes da asserção, e o nome e a descrição do status citam a fatura. O `conferir` continua sem a senha do banco.
- [x] **Step 20. Documentos de operação** (NFR7.26, NFR10.11; R-04, R-05):
  - `docs/operacao/observabilidade.md`: a seção de U5 com os códigos, os campos, `card.update` no lugar de `card.rename` e as consultas de `monitoring-design.md`;
  - `docs/operacao/volta-atras.md`: a seção "Cartões compartilhados (U5)" com a tabela, os efeitos (inclusive a exclusão de conta), a volta em homologação por `vercel alias set` e em produção por Instant Rollback, o passo SQL dos resumos, a consulta de compartilhamentos e a migração de correção, prontas para copiar;
  - `docs/operacao/liberacao.md`: em "Homologação conferida", a demonstração de B5, o LCP da fatura e a consulta de compartilhamentos com resultado zero;
  - `docs/operacao/ambientes.md`: seção 5, o "Cartão (referência)" da conta de teste.
- [x] **Step 21. Verificação e registro.** Rodar os comandos de `unit-test-instructions.md` e `npm run verify` (ou o CI do pull request, como nos ajustes rápidos, se a máquina não aguentar a integração). Escrever `code-summary.md`, `source-manifest.json` e `traceability.json`. Commitar na branch, em commits separados: `chore(aidlc)`, `feat(cards)`, `ci(deliver)` e `docs(operacao)`. Nada de pull request antes do fim da fatia.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "feature",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:103eb147034d314fc0bd4ee0d83032e76f23a682a9a718ea893108ab4b42a543",
  "contract_sha256": "sha256:4181c5eca975d646102b18b73ddaa3996683cdf76125be1e39f88586ba6633e0"
}
```
