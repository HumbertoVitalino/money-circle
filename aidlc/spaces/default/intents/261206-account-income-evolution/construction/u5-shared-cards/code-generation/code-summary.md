# Resumo do código — U5 (cartões compartilhados, fatura, pagamento e repasse)

U5 é a fatia 2 inteira. Ela entrega:
- os cartões fora do Perfil, numa tela própria (`/cartoes`) e num bloco "Cartões" no painel;
- o compartilhamento de um cartão com uma pessoa de um organizador comum: convite, aceite e recusa em Pendências, cancelamento, parar de compartilhar, sair, e o fim automático quando as duas deixam de ter um organizador comum;
- a compra à vista no cartão, que passa a contar no mês da fatura em todo lugar (`counting_month`), além da parcelada, que já contava assim;
- a fatura de cada mês (`/cartoes/<cardId>/fatura?mes=AAAA-MM`) dos dois lados, com os itens que a pessoa pode ver e uma linha somada para o resto;
- o pagamento (só o dono) e o repasse (só a convidada), que mudam a situação da fatura e nunca o saldo;
- a exclusão de conta e o fim de vínculo, que encerram os compartilhamentos.

A lista completa dos arquivos está em `source-manifest.json` (154 caminhos). Saíram do repositório os arquivos de cartão do Account (`src/account/domain/card*.ts`, `src/account/application/manage-cards*.ts`, `src/account/application/on-account-deleted*.ts`, `src/account/infrastructure/card-repository.ts`) e as ações de `src/app/(app)/perfil/cartoes/` (`actions.ts`, `card-handlers*.ts`); `CardsScreen` mudou de pasta com `git mv`.

## Arquivos por passo

- **Step 1 (contratos):** `inception/contract-design/contract-summary.md` (contratos 2, 6, 10, 12 e 13) e o cabeçalho de `src/cards/contracts/cards-port.v1.ts`.
- **Steps 3 e 4 (banco):**
  - `supabase/migrations/20261209091739_u5_shared_cards.sql`, num arquivo e numa transação: as tabelas `app.card_share`, `app.invoice_payment` e `app.invoice_transfer` com RLS forçada; as colunas `card_id`, `closing_day_used`, `invoice_month` e `counting_month` em `app.transaction`; o índice `transaction_card_month_idx`; os gatilhos de cartão e de mês; as funções de gravação, `app.card_invoice`, `app.my_cards`, os leitores de mês por `counting_month`, `app.cards_on_membership_ended` e `app.cards_on_account_deleted`;
  - o snapshot e o `_journal.json` em `supabase/migrations/meta/`, e `src/platform/db/schema.ts`.
- **Step 5 (testes do banco):** em `tests/integration/u5-cards/`: `shares`, `invites`, `auto-end`, `card-guard`, `invoice-month`, `invoice`, `guest-share`, `payments`, `transfers`, `month-readers`, `rls`, `privileges`, `deletion` e `migration`; e os ajustes em `tests/integration/u1`, `u1-income`, `u4`, `u4-balance` e `u5`.
- **Steps 6 e 7 (repositórios):** `src/cards/infrastructure/` (`card-repository`, `card-share-repository`, `invoice-repository`, `invoice-record-repository`, `cards-errors`), as leituras do Ledger em `transaction-repository.ts` e `installment-purchase-repository.ts`, e `tests/integration/u5-cards/repositories.test.ts`.
- **Steps 8 e 9 (domínio):** `src/cards/domain/` (`card`, `card-share`, `invoice-month`, `invoice`, `guest-share`), `src/ledger/domain/transaction-rules.ts` e `src/shared-kernel/money.ts`, com os testes ao lado.
- **Steps 10 a 12 (portas, casos de uso, registrador e dublês):**
  - `src/cards/application/` (`cards-port`, `on-membership-ended`, `on-account-deleted`), `src/ledger/application/` (`record-transaction`, `edit-transaction`, `ledger-port`) e `src/account/` sem as operações de cartão;
  - `src/platform/events/` (assinantes do Cards em `MembershipEnded` e `AccountDeleted`) e `src/platform/log/` (códigos `card.*`, `card_share.*`, `invoice.*`);
  - `src/testing/in-memory.ts` (`inMemoryCards`) e `src/testing/ledger-harness.ts`.
- **Step 13 (testes dos casos de uso, equivalências e desempenho):** `src/cards/application/cards-port.test.ts`, `src/ledger/application/card-purchase.test.ts`, `tests/integration/u5-cards/equivalence.test.ts`, `performance.test.ts`, `plans.test.ts`, o gerador `reference-volume.sql` e `tests/integration/support/cards*.ts`.
- **Steps 14 e 15 (servidor):** `src/app/_server/card-use-cases.ts`, `src/app/(app)/cartoes/actions.ts` e `card-handlers.ts`, as mudanças em `ledger-actions`, `ledger-handlers`, `messages`, `use-cases`, `ledger-use-cases` e `personal-balance-use-cases`; os testes `card-handlers.test.ts` e `tests/integration/u5-cards/server.test.ts`.
- **Steps 16 e 17 (telas):**
  - `src/app/(app)/cartoes/` (lista, carregando, erro) e `cartoes/[cardId]/fatura/` (tela, seletor de mês, erro);
  - o bloco "Cartões" em `painel/blocks.tsx` e `painel/page.tsx`; os convites em `pendencias/`; `perfil/cartoes/page.tsx` redireciona para `/cartoes`;
  - `src/ui-kit/`: `CardList`, `CardShareDialog`, `InvoiceSummary`, `InvoiceItems`, `InvoiceRecordForm`, `PendingList` e `QuickAdd` (cartão também na compra à vista, sempre começando em "Sem cartão");
  - os testes de tela `CardsScreen`, `InvoiceScreen`, `error`, `CardShareDialog`, `PendingList`, `cards-block` e `QuickAdd`.
- **Step 18 (ponta a ponta):** `e2e/u5-cards/` (`cards`, `share`, `purchase`, `invoice`, `records`, `auto-end`), `e2e/support/cards.ts` e os ajustes em `e2e/u4/` e `e2e/homologacao/entrega.spec.ts`.
- **Step 19 (semente, Lighthouse e entrega):** `scripts/lighthouse-landed.mjs` e o seu teste, `scripts/lighthouse-dashboard.mjs` (painel e as duas faturas), `scripts/seed-dashboard-reference.mjs` ("Cartão (referência)" com 50 compras), `scripts/verify.mjs` e `.github/workflows/deliver.yml`.
- **Step 20 (operação):** `docs/operacao/observabilidade.md`, `volta-atras.md`, `liberacao.md` e `ambientes.md`.

## Decisões

- A parte da convidada fica numa cópia só no banco (`private.card_guest_share`), usada pela fatura e pelo aviso de repasse acima do que falta; o domínio em TypeScript tem a mesma regra, conferida pelos testes de equivalência.
- `counting_month` é gravado pelos gatilhos (o mês da fatura na compra com cartão, o mês da data nas outras); todos os leitores de mês passam a usar essa coluna, com o índice novo.
- A fatura vem de uma leitura só (`app.card_invoice`), com `app.my_cards` lido junto para o nome, o papel e o compartilhamento ativo, porque a lista fechada de chaves do contrato 13 não os tem.
- O cabeçalho da fatura vem antes da lista no documento, sem esqueleto entre eles (NFR1.53); o bloco "Cartões" do painel falha sozinho.
- A folha de compartilhamento sai de cena enquanto "Parar de compartilhar?" pergunta, para só haver um modal por vez.
- A conferência do Lighthouse (`lighthouse-landed.mjs`) recusa uma medida que não chegou à página pedida, ao mês pedido, ou que veio com menos de 3 execuções.

## Desvios e motivos

Estão no diário da etapa (`memory.md`, seção Deviations). Os principais:
- os testes de cartão do Account saíram com o código; o que eles conferiam passou para `cards-port.test.ts` e `tests/integration/u4/cards.test.ts`;
- `parseAmountInput` no lugar de `parseBrlToCents`, que o plano cita mas não existe;
- testes de U1 e U4 que fixavam o comportamento que U5 muda por desenho foram ajustados, sem afrouxar nada;
- três trocas por `sed -i` pelo shell no começo (Steps 3, 4 e 13), registradas; depois, só pela ferramenta de edição.

## Testes por camada

- **Unidade e componentes (Vitest):** domínio do Cards e do Ledger, casos de uso, registrador, eventos, ações do servidor (56 testes em `card-handlers.test.ts`) e telas.
- **Integração (Supabase local):** 19 arquivos em `tests/integration/u5-cards/`, com RLS por papel e por não membro, funções restritas, gatilhos, migração sobre dados existentes, equivalências TS e SQL, desempenho e planos.
- **Ponta a ponta (Playwright, com o axe):** 6 arquivos em `e2e/u5-cards/`.
- **Scripts (`node --test`):** `scripts/lighthouse-landed.test.mjs`.

## Medidas de desempenho (Supabase local, pool de uma conexão)

| Medida | p95 | Limite |
|---|---|---|
| `getInvoice` do dono | 21,0 ms | 500 ms |
| `getInvoice` da convidada | 36,2 ms | 500 ms |
| `listMyCards` | 9,1 ms | |
| `canUseCard` | 5,0 ms | |
| `getClosingDay` | 7,0 ms | |
| ações de cartão | 13 a 21 ms | |
| Pendências com convites (NFR1.37) | 178,8 ms | 600 ms (parada) |
| 36 meses | 31,0 ms | |
| 12 meses | 33,9 ms | |
| fatura com 600 compras | 36,5 ms | 1 s (paginação) |
| migração sobre o volume de referência | 4.967 ms | 30 s |

Os dois portões passaram: a paginação não entra, e as Pendências ficaram abaixo de 600 ms.

## Resultado das execuções locais

- `npx tsc --noEmit -p .`: sem erros.
- `npx eslint . --max-warnings=0`: sem avisos.
- `npx prettier --check .`: tudo formatado.
- `npx vitest run --project unit`: 172 arquivos, 1.864 testes aprovados.
- `npx vitest run --project integration tests/integration/u5-cards`: 19 arquivos, 225 testes aprovados.
- `node --test scripts/lighthouse-landed.test.mjs`: 5 aprovados.
- `npx playwright test e2e/u5-cards e2e/u4/installments.spec.ts e2e/u4/a11y-keyboard.spec.ts e2e/u4/failure.spec.ts e2e/quick-wins`: na primeira rodada, 15 aprovados e 4 reprovados, todos por defeito de código ou de teste (o `<dl>` do resumo da fatura, a confirmação coberta pela folha de compartilhamento, o painel de data não aberto, a parte de Ana zero sem renda). Corrigidos uma vez; os 4 arquivos rodados de novo, todos aprovados (6 testes).
- `npm run test:coverage` (unidade e integração com cobertura): interrompido pelo sistema por falta de memória na máquina, sem resultado. Não foi repetido; o piso de 80% de linhas fica para o CI do pull request, sem mudança no `vitest.config.ts`.

## Testes não executados nesta etapa

- `node scripts/lighthouse-dashboard.mjs` (o passo Lighthouse do `verify`): a mediana do LCP do painel e das duas faturas (NFR1.52) fica para o `verify` no CI do pull request.
- A etapa de cartão da semente (`seed-dashboard-reference.mjs`) e o Lighthouse da fatura em homologação: precisam da homologação e rodam na entrega, depois do merge em `develop`.
- A cobertura (`npm run test:coverage`): interrompida por falta de memória na máquina; o piso de 80% de linhas é conferido no CI.
- A integração completa (fora de `tests/integration/u5-cards`): os arquivos de U1 e U4 ajustados rodaram nos passos anteriores; a rodada completa fica para o CI.
- `npm run verify` inteiro: as partes rodaram separadas (tipos, lint, formatação, unidade e integração com cobertura, os subconjuntos de ponta a ponta); a ponta a ponta completa fica para o CI.

## O que ficou de fora

- Na edição de um lançamento (`EditScreen`), a escolha de cartão de uma compra à vista: a ação já aceita `cardId`, mas a tela não ganhou a lista nesta entrega (diário, Interpretations, Step 16).
