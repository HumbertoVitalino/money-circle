# Componentes lógicos — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `security-design.md`, `performance-design.md`, `reliability-design.md` e `observability-design.md` de U5;
- `components.md` e `decisions.md` da inception (Cards, Ledger, IncomeSplit, PersonalBalance, Account; ADR-013 e ADR-018);
- contratos 2, 6, 10, 12 e 13 de `contract-summary`.

U5 não cria serviço nem processo novo. Tudo roda no mesmo app Next.js da Vercel (`gru1`) e no mesmo PostgreSQL do Supabase (`sa-east-1`). Os componentes abaixo são fronteiras de código e de banco.

## Inventário

| Componente | Onde | O que é dele | Fala com |
|---|---|---|---|
| Cards (novo) | `src/cards/` (`domain/`, `application/`, `infrastructure/`, `contracts/cards-port.v1.ts`) | `app.card` (vem do Account), `app.card_share`, `app.invoice_payment`, `app.invoice_transfer`, as funções `app.invite_to_card`, `app.answer_card_invite`, `app.cancel_card_invite`, `app.end_card_share`, `app.my_cards`, `app.my_card_invites`, `app.my_card_eligible_guests`, `app.card_invoice`, `app.record_invoice_payment`, `app.delete_invoice_payment`, `app.record_invoice_transfer`, `app.delete_invoice_transfer`, `app.cards_on_membership_ended`, `app.cards_on_account_deleted`, as auxiliares `app.is_active_card_guest` e `app.card_closing_day_for` (no esquema `app`, porque são chamadas por política e por gatilho que rodam como quem chama), e `private.card_eligible_guests` e `private.split_cents_by_shares` | Lê vínculos do Organizers e a Divisão do IncomeSplit só dentro das funções restritas (contrato 13). Recebe `MembershipEnded` e `AccountDeleted` pelo barramento. Nunca chama o Ledger (ADR-013). |
| Ledger (muda) | `src/ledger/` | As colunas novas de `app.transaction` (`card_id`, `closing_day_used`, `invoice_month`, `counting_month`), os gatilhos `app.transaction_card_guard` e `app.installment_purchase_card_guard` (SECURITY INVOKER), `app.invoice_month`, os leitores de mês por `counting_month` e `app.write_installments`, que passa a ligar a marca `app.installments_write` | Chama `CardsPortV1.canUseCard` e `getClosingDay` para a prévia e a validação do registro rápido. O banco confere de novo. |
| IncomeSplit (muda) | `src/income-split/` e migrações | `private.month_split_core`, extraído de `app.month_split` sem mudar a resposta (a chave interna `leftoverRank` é tirada por `app.month_split`); `private.split_expense_total` por `counting_month` | É lido pelo Cards só dentro de `app.card_invoice`. |
| PersonalBalance (muda pouco) | `src/personal-balance/` e migrações | `app.my_share_inputs` e `private.balance_on_transaction` por `counting_month`; `loadPendingFor` e `loadPendingBlock` (`src/app/_server/personal-balance-use-cases.ts`) ganham a lista `cardInvites` | Não lê pagamento nem repasse (BR7.1). Lê os convites só por `CardsPortV1.listMyCardInvites`. |
| Account (perde o cartão) | `src/account/` | Sai `manage-cards.ts`, `domain/card.ts`, `card-repository.ts` e `AccountPortV1.getCardClosingDay`. A reação a `AccountDeleted` deixa de apagar cartões. | O Cards faz isso agora (contrato 10). |
| WebApp (muda) | `src/app/(app)/cartoes/` (R10, R11, R12), bloco "Cartões" do painel, convite em Pendências (`PendingScreen`, com [Aceitar] e [Recusar]), cartão no registro rápido (R9) | Telas e ações | Só pelas portas. `perfil/cartoes` redireciona para `/cartoes`. |

## Domínios de falha e alcance

| Falha | Alcance | Contenção |
|---|---|---|
| `app.card_invoice` lenta ou com erro | Só a tela da fatura e o total do bloco "Cartões" | `Suspense` e `ErrorBoundary` por bloco (NFR3.42); o painel continua. |
| Gatilho do cartão recusa uma escrita | Só aquela compra | A ação devolve NOT_FOUND ou VALIDATION e mantém o formulário. A exclusão de conta e a regeneração das parcelas têm ramos próprios antes das conferências (NFR2.34), então não são recusadas por causa do cartão. |
| `app.my_card_invites` com erro | A tela de Pendências e o bloco do painel | O `error.tsx` de Pendências e o `ErrorBoundary` do bloco, com [Tentar de novo] (NFR3.42). |
| Reação a `MembershipEnded` falha | A saída do organizador inteira é desfeita | É o desejado (NFR3.39): nada fica pela metade. |
| Reação a `AccountDeleted` falha | A exclusão de conta inteira é desfeita | Ordem fixa do ADR-018 (NFR3.40). |
| Leitor de mês esquecido sem `counting_month` | Uma compra à vista no cartão contaria no mês da data | O teste de equivalência do saldo de U4 (NFR8.8) e os testes de NFR3.41 e NFR9.2 rodam com compras à vista no cartão. Os dublês usam `countingMonth`. |

## Recursos compartilhados

- **Banco do Supabase:** as tabelas novas e a coluna nova dividem o mesmo banco e o mesmo limite do plano gratuito (NFR1.57).
- **Barramento de eventos** (`src/platform/events/bus.ts`): o Cards entra como assinante de dois eventos, na ordem do catálogo.
- **Registrador** (`src/platform/log/logger.ts`): ganha as rotas de U5 na lista fechada.
- **Semente e Lighthouse da homologação:** o passo de semeadura e o passo de Lighthouse do `deliver.yml` passam a cobrir também a fatura (NFR1.52).
