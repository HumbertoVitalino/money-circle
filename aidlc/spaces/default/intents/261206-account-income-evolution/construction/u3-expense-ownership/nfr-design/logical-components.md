# Componentes lógicos — U3 ("de quem é" e confirmação)

**Entradas:**
- os cinco desenhos desta etapa;
- `functional-spec.md` de U3;
- contratos 2, 10, 12 e 16 de `contract-summary`.

U3 não cria serviço nem tabela. Ele muda o Ledger nas quatro camadas (`src/ledger/`: domínio, aplicação, infraestrutura e contratos), mais o banco e as telas do gasto.

## Inventário

| Componente | Onde | O que muda em U3 | Domínio de falha |
|---|---|---|---|
| Domínio do Ledger | `src/ledger/domain/` | O tipo `Ownership`, `decideConfirmation` (igual a `app.decide_confirmation`), a `rule` de BR7.4 e a validação de BR1.3 e BR1.6. | Puro; falha só em teste. |
| Casos de uso do Ledger | `src/ledger/application/` | Registrar e editar com `ownership`; `answerConfirmation`; `decideRefused`; `onMembershipEndedLedger`, assinante de `MembershipEnded`. | Transação da ação. A saída fica na transação de quem publica. |
| Repositórios do Ledger | `src/ledger/infrastructure/` | Colunas novas; as três leituras de pendência e de parte; as chamadas às duas funções restritas. | Banco. |
| Porta do Ledger | `src/ledger/contracts/` (`LedgerPortV2`) | `listMyPendingConfirmations`, `listMyRefusedExpenses` e `getMyShareInputs` (contrato 2), lidas por U4. | Mesma do repositório. |
| Banco do Ledger | migração de U3 | Cinco colunas por tabela, checks, seis índices parciais e três gatilhos. Também `app.decide_confirmation`, `app.ledger_write_context`, `app.answer_expense_confirmation` e `app.refuse_pending_on_exit`, e as versões novas de `ensure_series_month`, `write_installments` e `private.split_expense_total`. | Banco; tudo dentro da transação de quem chama. |
| Barramento de eventos | `src/platform/events/bus.ts` | Mais um assinante de `MembershipEnded`, registrado depois do IncomeSplit. O teste de ordem (`subscribersOf`) cresce. | Em processo e síncrono. |
| Telas do gasto | `src/app/(app)/` | `OwnershipChoice` no lugar de `SplitModeSection`; as ações de confirmação e de recusado na edição; as marcas na lista; o campo oculto da revisão. | Navegador e ação do servidor. |
| Registrador | `src/platform/` | Três códigos de rota. | Nenhum novo. |
| Documentos de operação | `docs/operacao/` | `observabilidade.md` e `volta-atras.md`. | — |

## Raio de impacto

- **A saída do organizador** passa a depender do Ledger. Uma falha no assinante desfaz a saída inteira (NFR3.18), o que é o comportamento certo: ninguém sai deixando gastos esperando sem dono. O teste de ordem e o de falha injetada protegem esse caminho.
- **A Divisão** (`private.split_expense_total`) muda de filtro. Um erro aqui afeta as cotas de todo organizador compartilhado. O teste de equivalência de U1 e o de NFR3.21 cobrem isso.
- **O registro rápido e a edição** passam pelo gatilho novo. Um erro no gatilho bloqueia toda gravação de gasto. Por isso os testes de integração do gatilho rodam em cada tabela, e o e2e do registro rápido continua no `verify`.
- **O código anterior**, depois de uma volta atrás, continua funcionando pela ponte (NFR10.6).

## Recursos compartilhados

- As três tabelas do Ledger, a `app.membership` (travada com `for share` pelo gatilho e com `for update` pela saída) e o snapshot da Divisão (só lido).
- A configuração local `app.ledger_confirmation_write`, que só as funções restritas ligam, e a marca `app.membership_end.m<id>` de U1, que a função da saída lê.
- O papel `postgres`, dono das funções, que o gatilho confere.
