# Plano de código — U3 ("de quem é" e confirmação)

## Summary

- Builds: o "de quem é" de cada gasto de organizador compartilhado (Dividida, Só minha, Só de [nome]) no lugar de "Dividida/Individual"; a confirmação e a recusa pela pessoa nomeada, com a revisão vista; a decisão de quem lançou sobre um recusado; a reconfirmação ao mudar valor, data ou dono; a recusa automática na saída do organizador; a Divisão contando só `split`; e as três leituras da porta para U4
- Touches: `supabase/migrations/` (uma migração nova, sem apagar dados), `src/ledger/`, `src/platform/db/schema.ts`, `src/platform/events/registry.ts`, `src/platform/log/logger.ts`, `src/ui-kit/OwnershipChoice/` (no lugar de `src/ui-kit/SplitMode/`), `src/ui-kit/registrations/u6.ts`, `src/ui-kit/contracts/extension-points.v1.ts`, `src/ui-kit/QuickAdd/`, `src/app/(app)/` (edição, lista, handlers e ações), `src/app/_server/`, `src/testing/in-memory.ts`, `tests/integration/u3-ownership/`, `e2e/u3-ownership/`, os testes existentes que usam "Dividida/Individual", `docs/operacao/` e `inception/contract-design/contract-summary.md`
- Tests: cerca de 60 de unidade e componente, 55 de integração contra o Supabase local, 6 arquivos ponta a ponta com o axe e 1 teste de equivalência TypeScript/SQL

**Entradas:**
- o desenho funcional de U3 (`functional-spec.md`, `entities.md`, `rules.md`, com BR1.1 a BR9.2 e as mudanças de contrato listadas no fim de `rules.md`);
- os requisitos não funcionais de U3 (NFR1.19 a NFR1.31, NFR2.14 a NFR2.20, NFR3.14 a NFR3.23, NFR4.3, NFR5.3, NFR6.3, NFR7.12 a NFR7.16, NFR8.7, NFR10.6 e NFR10.7), com as respostas Q1 e Q2;
- o desenho não funcional de U3, com as correções das revisões:
  - os auxiliares do gatilho ficam em `app`;
  - o caminho restrito vem antes da revisão;
  - a ordem das travas é fixa;
  - as séries de Q2 são recusadas na saída;
  - há uma premissa sobre as funções que ligam a marca;
- `infrastructure-specification.md`, `cicd-pipeline.md` e `monitoring-design.md` de U3;
- `contract-summary` (contratos 2, 10, 12 e 16), `unit-of-work.md` (U3), `interaction-spec.md` (`OwnershipChoice`) e `design-system-mapping.md`;
- o Testing Contract do time: test-after, estratégia Standard e piso de 80% de linhas.

**Branch:** `feature/slice-1-core`, a mesma de U1 e U2. U3 entra em `develop` no segundo PR da fatia 1, junto com U2 e U4 (`team.md`).

**Rastreabilidade das histórias:**
- **US2.1:** escolher de quem é o gasto;
- **US2.2:** confirmar ou recusar, e o que quem lançou faz com o recusado;
- **US2.3:** reconfirmar quando o gasto muda;
- **US7.1:** a parte de U3 nos testes de acesso.

## Passos

### Base

- [x] **Step 1. Contratos.** Atualizar `inception/contract-design/contract-summary.md` com o que o desenho de U3 decidiu:
  - **contrato 2:**
    - `OwnershipV2` de `member` ganha `confirmationRevision: number` (NFR3.16);
    - `ExpenseViewV2` troca `splitMode` por `ownership`;
    - entram `getMyShareInputs`, `listMyPendingConfirmations` e `listMyRefusedExpenses`; as duas listas têm limite de 100 (NFR1.22);
    - `MonthTotalsV2.expenseCents` e os totais por categoria deixam de fora `pending` e `refused` (BR7.2).
  - **contrato 10:** o Ledger (U3) assina `MembershipEnded` depois do IncomeSplit e chama `app.refuse_pending_on_exit` (BR6.1).
  - **contrato 12:**
    - `app.answer_expense_confirmation(p_kind text, p_id uuid, p_answer text, p_revision integer) returns integer`, com `p_answer` em `confirmed` ou `refused` (os valores do contrato) e as recusas de NFR2.14;
    - a coluna `confirmation_revision`;
    - as regras de BR3.1 a BR3.5, inclusive BR3.3 (a) e (b);
    - o grupo de BR5.2;
    - `app.decide_confirmation`, `app.ledger_write_context` e `app.refuse_pending_on_exit`;
    - `grant update (ownership, owner_membership_id)`.
  - **contrato 16:** `app.refuse_pending_on_exit` passa a ler a marca da saída, como o congelamento.

  Atualizar do mesmo jeito o cabeçalho de `src/ledger/contracts/ledger-port.v2.ts`. (rules.md, "Mudanças de contrato que U3 faz no mesmo trabalho"; NFR3.16)
- [x] **Step 2. Conferir o executor de testes.** Antes do primeiro teste, rodar o comando de integração de `unit-test-instructions.md`. Ele deve sair sem testes encontrados, o que confirma que o Vitest e o Supabase local estão prontos. Nenhuma mudança de configuração de teste é esperada. Se a pasta nova não for incluída, ajustar só os padrões de arquivo, nunca o piso.

### Banco (camada de dados)

- [x] **Step 3. Migração `supabase/migrations/<horário>_u3_expense_ownership.sql`**, numa transação, sem remover coluna nem função, na ordem de NFR10.6:
  1. **Colunas novas** em `app.transaction`, `app.recurring_series` e `app.installment_purchase`, todas aceitando nulo, exceto a revisão:
     - `ownership text` (entities.md `Ownership`; BR1.1, BR1.2);
     - `owner_membership_id uuid`, com referência a `app.membership` (BR1.3);
     - `confirmation_status text` e `confirmation_answered_at timestamptz` (BR2.1, BR2.4);
     - `confirmation_revision integer not null default 0` (NFR3.16).
  2. **Conversão**, com UPDATE comum, antes de qualquer gatilho novo: `split_mode = 'split'` vira `ownership = 'split'`; `split_mode = 'individual'` vira `ownership = 'author'`; o Pessoal fica nulo. (BR8.2)
  3. **Checks** nas três tabelas (ADR-014; BR1.3, BR2.1):
     - `ownership in ('split','author','member')`;
     - `confirmation_status in ('pending','confirmed','refused')`;
     - `(ownership = 'member') = (owner_membership_id is not null)`;
     - `(ownership = 'member') = (confirmation_status is not null)`;
     - a referência composta `(organizer_id, owner_membership_id)` a `app.membership (organizer_id, id)`, como `*_author_same_organizer_fk`.
  4. **Seis índices parciais** (NFR1.31):
     - `<tabela>_pending_owner_idx on (owner_membership_id) where confirmation_status = 'pending'`;
     - `<tabela>_refused_author_idx on (author_membership_id) where confirmation_status = 'refused'`.
  5. **Funções:**
     - `app.decide_confirmation(...)`: `immutable` e pura, com BR3.1 a BR3.5 (NFR8.7);
     - `app.ledger_write_context(p_organizer_id, p_named_membership_id)`: `security definer`; exige participação ativa do chamador no organizador; trava a participação nomeada com `for share` (BR1.3; NFR3.17);
     - **três funções de gatilho**, `security invoker`, cada uma com as colunas de reabertura da sua tabela (NFR3.23). Os passos têm ordem fixa: (1) ponte com `split_mode`, em que `ownership` vence; (2) caminho restrito, com a marca `app.ledger_confirmation_write` e `current_user = 'postgres'`; (3) revisão; (4) contexto de quem grava e a trava; (5) situação (BR3.6, BR8.4; NFR2.16, NFR3.20);
     - **os gatilhos:** `transaction_ownership_guard`, `recurring_series_ownership_guard` e `installment_purchase_ownership_guard`, `before insert or update ... for each row`;
     - `app.answer_expense_confirmation`: travas na ordem de NFR3.15, a revisão, o grupo de BR5.2, e a marca ligada e desligada também no erro (BR2.3, BR2.4, BR5.2; NFR2.14, NFR3.14 a NFR3.16, NFR3.22);
     - `app.refuse_pending_on_exit(p_membership_id)`: a guarda de `freeze_split_on_exit` com a marca `app.membership_end.m<id>`; passa a `refused` as linhas `pending` e as séries `member confirmed` da participação, com a marca da transação (BR6.1; Q2; NFR2.17, NFR3.19).
  6. **Funções recriadas** com `create or replace`, mantendo assinaturas e privilégios:
     - `app.ensure_series_month` e `app.write_installments`: copiam as cinco colunas da série ou da compra, com a marca ligada e desligada (BR5.1; NFR3.19, NFR3.22);
     - `private.split_expense_total`: o filtro passa a ser `ownership = 'split'` (BR7.1; NFR1.26).
  7. **Privilégios:**
     - `grant update (ownership, owner_membership_id)` nas três tabelas;
     - nenhum `grant update` em `confirmation_status`, `confirmation_answered_at` nem `confirmation_revision`;
     - `revoke all ... from public, anon` e `grant execute ... to authenticated` nas funções chamáveis;
     - `revoke all` das funções de gatilho para todos os papéis.

     (BR2.6; NFR2.15, NFR2.18)
- [x] **Step 4. Esquema Drizzle.** Em `src/platform/db/schema.ts`, acrescentar as cinco colunas, os checks e os índices do Step 3 às três tabelas. Gerar e conferir o snapshot de `supabase/migrations/meta`, como em U1 e U2. `splitMode` continua no esquema, mas o código de U3 não o lê (BR8.4).
- [x] **Step 5. Testes do banco (depois dos Steps 3 e 4).** Em `tests/integration/u3-ownership/`:
  - `trigger.test.ts`: o gatilho em cada tabela.
    - **Situação:** registrar Só de outra pessoa dá `pending`; nomeando a si dá `confirmed`; um confirmado editado por outra pessoa volta a `pending`; um confirmado editado pela pessoa nomeada continua confirmado; com a participação encerrada, dá `refused`; descrição e categoria não mudam a situação (BR3.1 a BR3.5).
    - **Revisão:** cada coluna de NFR3.23 sobe a revisão e as outras não (NFR3.23).
    - **Marca forjada:** como `authenticated`, ligar a marca à mão e fazer INSERT direto com `confirmed`; o gatilho decide (NFR2.16).
  - `bridge.test.ts`: gravar só `split_mode`, como o código anterior; gravar só `ownership`; gravar os dois, e `ownership` vence; o Pessoal fica nulo (BR8.4; NFR3.20).
  - `answer.test.ts`:
    - as recusas de NFR2.14: quem lançou, outro membro, ex-membro, não membro, sem sessão, resposta inválida e gasto que não espera;
    - a revisão antiga dá 40001 (NFR3.16 a);
    - o grupo de série e de compra, deixando de fora a ocorrência mudada "só este mês" (BR5.2; NFR3.14);
    - uma falha forçada no grupo não muda nada;
    - com a marca desligada depois, uma gravação comum na mesma transação passa pelo gatilho (NFR3.22).
  - `exit.test.ts`:
    - a saída recusa as pendências e as séries confirmadas (Q2), e as ocorrências já escritas continuam confirmadas (BR6.2);
    - a repetição devolve 0;
    - a participação ativa, ou encerrada antes com algo sobrando, dá 42501 (NFR2.17);
    - `ensure_series_month` depois da saída gera ocorrências `refused` (NFR3.19);
    - uma falha forçada desfaz a saída (NFR3.18).
  - `privileges.test.ts` (NFR2.15, NFR2.18; R-05 da revisão do desenho não funcional):
    - UPDATE direto das três colunas da confirmação dá 42501, e `has_column_privilege` confirma;
    - os donos das funções são `postgres`, por `pg_proc.proowner`;
    - o conjunto das funções com `ledger_confirmation_write` em `prosrc` é exatamente as quatro;
    - os `execute` estão como planejado;
    - `app.ledger_write_context` para um organizador de que a pessoa não é membro dá 42501;
    - o catálogo de RLS forçada continua cobrindo as três tabelas.
  - `concurrency.test.ts`: duas conexões em cada caso.
    - confirmar e recusar ao mesmo tempo (NFR3.15);
    - editar o valor e confirmar ao mesmo tempo (NFR3.16 b);
    - nomear e a pessoa sair ao mesmo tempo (NFR3.17);
    - uma resposta e uma saída ao mesmo tempo, sem impasse (NFR3.15).
  - `split.test.ts`:
    - a Divisão soma só `split`, e um mês congelado não muda ao responder ou mudar de quem é (BR7.1, BR7.6; NFR1.26);
    - as somas ao centavo de NFR3.21.
  - `migration.test.ts`: a migração sobre dados com `split`, `individual`, Pessoal, séries e compras converte tudo; depois dela, o código anterior grava `split_mode` e a Divisão continua certa; a migração também roda do zero (BR8.2; NFR10.6).

  Rodar o comando de integração de U3.

### Acesso a dados

- [x] **Step 6. Repositórios do Ledger.** Em `src/ledger/infrastructure/`:
  - **`transaction-repository.ts`:**
    - grava e lê as colunas novas; o insert envia `ownership` e `owner_membership_id`, nunca a situação;
    - `setOwnership(id, ownership)` no lugar de `setSplitMode`;
    - `answer(kind, id, answer, revision)` pela função restrita;
    - `listMyPending()` e `listMyRefused()`, com as consultas de NFR1.22 e limite de 100;
    - `shareInputs(from, to)`, com a `rule` de BR7.4 calculada no SQL;
    - os totais do mês, por categoria e por organizador, sem `pending` nem `refused` (BR7.2);
    - a lista do mês com o `left join` de `app.membership` para as marcas (BR7.3; NFR1.19).
  - **`recurring-series-repository.ts` e `installment-purchase-repository.ts`:** as colunas novas e `setOwnership`, no lugar de `setSplitMode`.
  - **Erros:** tradução no ponto de entrada do repositório. 22023 vira VALIDATION, 42501 vira NOT_FOUND, 40001 e 40P01 viram CONFLICT, e o resto vira UNEXPECTED (NFR7.14).
  - **A saída:** chama `app.refuse_pending_on_exit` na transação de quem publica (NFR3.18).
- [x] **Step 7. Testes dos repositórios (depois do Step 6).** `tests/integration/u3-ownership/repositories.test.ts`:
  - cada operação nova;
  - as listas com gastos em 2 organizadores e de outra pessoa (NFR2.19);
  - `shareInputs` sem descrição nem autor;
  - os totais sem pendentes e recusados;
  - a tradução de cada código de erro;
  - a leitura logo depois de uma resposta já mostra a mudança (NFR1.23).

  Rodar.

### Regras de negócio

- [x] **Step 8. Domínio do Ledger.** Novo `src/ledger/domain/ownership.ts`:
  - a constante `OWNERSHIP_KINDS` e o tipo `Ownership`, da qual saem o check, o esquema `zod` e as opções da tela (ADR-014);
  - `resolveOwnership`, no lugar de `resolveSplitMode` em `transaction-rules.ts`: o Pessoal fica sem escolha; a pessoa nomeada tem de ser ativa e diferente de quem lançou; com um só membro ativo, não há "Só de" (BR1.2, BR1.3, BR1.6);
  - `ownershipOptions(viewer, author, members)`, as opções do ponto de vista de quem grava (BR1.4);
  - `decideConfirmation(...)`, igual a `app.decide_confirmation` (BR3.1 a BR3.5);
  - `needsReconfirm(...)`, para o aviso (BR3.4);
  - `shareRule(...)`, com full, split ou zero (BR7.4);
  - `rowMark(...)`, com os textos de BR7.3 e BR6.3.

  São funções puras que devolvem `Result`.
- [x] **Step 9. Testes do domínio (depois do Step 8).** Vitest: cada regra com limites; a tabela de casos de `decideConfirmation` (3 escolhas × 3 situações × quem grava × participação ativa ou encerrada × com e sem reabertura); `rowMark` para cada ponto de vista. (AC2.1.x, AC2.2.x, AC2.3.x)

  Rodar.

### Casos de uso e portas

- [x] **Step 10. Porta e casos de uso.** Em `src/ledger/contracts/ledger-port.v2.ts`:
  - `OwnershipV2`, como no Step 1;
  - `ShareInputV2`;
  - as três leituras novas;
  - `splitMode` sai de `ExpenseViewV2`.

  Em `src/ledger/application/`:
  - `record-transaction.ts` e `edit-transaction.ts`: recebem `ownership` (BR1.1 a BR1.6, BR3.1 a BR3.4);
  - `change-ownership.ts`, no lugar de `change-split-mode.ts`: troca de quem é, inclusive de uma compra inteira, como hoje;
  - `answer-confirmation.ts`: confirmar ou recusar com a revisão (BR2.3, BR2.4, BR5.2);
  - `decide-refused.ts`: "Fica só minha" e "Dividir" como `change-ownership` sem marca; "Apagar" pelo caso de apagar de hoje; "só este mês" e "este e os próximos" nas séries (BR4.1, BR4.4, BR5.3, BR5.4);
  - `on-membership-ended.ts`: a reação do Ledger (BR6.1);
  - `ledger-port.ts`: as três leituras.

  Em `src/platform/events/registry.ts`, assinar `MembershipEnded` com o Ledger depois do IncomeSplit, e a ordem cresce no teste de `subscribersOf` (contrato 10).

  Quem usa `splitMode` passa a usar `ownership`:
  - `src/app/_server/income-split-deps.ts`;
  - `src/income-split/application/read-split.test.ts`.

  (US2.1 a US2.3)
- [x] **Step 11. Registrador.** Em `src/platform/log/logger.ts`, sai `transaction.split_mode` e entram `transaction.ownership`, `transaction.confirm` e `transaction.refuse` na lista de rotas, com um comentário sobre o código anterior. (NFR7.13)
- [x] **Step 12. Dublês em memória.** Em `src/testing/in-memory.ts`:
  - as colunas novas nas três tabelas;
  - `decideConfirmation` e a revisão aplicados em cada gravação;
  - a resposta ao grupo;
  - a saída que recusa pendências e séries;
  - a cópia nas ocorrências e parcelas;
  - as três leituras;
  - os totais sem pendentes e recusados.

  (NFR8.7; `team.md`)
- [x] **Step 13. Testes dos casos de uso, da plataforma e do desempenho (depois dos Steps 10 a 12).**
  - `src/ledger/application/*.test.ts`, com os dublês. Por caso de uso: sucesso, VALIDATION, NOT_FOUND e CONFLICT. Também a reação à saída e "só este mês" contra "este e os próximos". `split-mode.test.ts` sai, e `ownership.test.ts` entra no lugar.
  - `src/platform/events/registry.test.ts` (ou o teste de ordem que existe): o Ledger vem depois do IncomeSplit.
  - `src/platform/log/logger.test.ts`: os três códigos saem como estão, sem valores nem identificadores (NFR7.12).
  - `tests/integration/u3-ownership/equivalence.test.ts`: `decideConfirmation` contra `app.decide_confirmation` e `shareRule` contra a `rule` do SQL, na tabela de casos (NFR8.7).
  - `tests/integration/u3-ownership/logs.test.ts`: as ações registram só código e resultado (AC7.1.4; NFR7.12).
  - `tests/integration/u3-ownership/plans.test.ts`: o volume de Q1 mais 1.000 organizadores, com `VACUUM ANALYZE`; nenhum `Seq Scan` nas três tabelas; os índices parciais usados (NFR1.25, NFR1.28, NFR1.29, NFR1.31).
  - `tests/integration/u3-ownership/performance.test.ts`: 10 aquecimentos e 100 medidas de cada operação de NFR1.19 a NFR1.24 e NFR1.26.

  Rodar.

### Ações do servidor

- [x] **Step 14. Handlers e ações.** Em `src/app/(app)/ledger-handlers.ts`, pelo `handle(route, schema, run)`, que passa por `guarded`:
  - o esquema `zod` de `ownership` sai de `OWNERSHIP_KINDS`;
  - `handleChangeOwnership` (`transaction.ownership`), no lugar de `handleChangeSplitMode`;
  - `handleConfirmExpense` (`transaction.confirm`) e `handleRefuseExpense` (`transaction.refuse`), com a revisão;
  - `handleDecideRefused` (`transaction.ownership`);
  - registrar e editar aceitam `ownership` no lugar de `splitMode`.

  Ligar as ações em `ledger-actions.ts` e `actions.ts`, e os casos de uso em `src/app/_server/ledger-use-cases.ts` e `use-cases.ts`. Os textos, inclusive os de CONFLICT de NFR3.15 e NFR3.16, ficam em `messages.ts`. (US2.1 a US2.3; NFR2.20, NFR7.13)
- [x] **Step 15. Testes das ações (depois do Step 14).**
  - `ledger-handlers.test.ts`, com os dublês: sucesso, VALIDATION, NOT_FOUND, CONFLICT, outra origem recusada e erro inesperado, para cada ação nova.
  - `tests/integration/u3-ownership/server.test.ts`: outra origem em cada ação nova, contra o Supabase local (NFR2.20).

  Rodar.

### Telas

- [x] **Step 16. `OwnershipChoice` e as telas do gasto.**
  - **`src/ui-kit/OwnershipChoice/`**, no lugar de `src/ui-kit/SplitMode/`:
    - os estados de `interaction-spec.md`: default, only-other, member-pick, reconfirm, hidden e disabled. O estado locked fica para U7;
    - um `radiogroup` com a legenda "De quem é";
    - as frases ligadas por `aria-describedby`;
    - os nomes longos encurtados, com o nome inteiro no rótulo acessível.

    (BR9.1; NFR6.3)
  - **Ponto de extensão:**
    - `src/ui-kit/contracts/extension-points.v1.ts`: a entrada da marca troca `splitMode` por `ownership`, mais o ponto de vista;
    - `src/ui-kit/registrations/u6.ts`: a seção `ownership` com `OwnershipChoice`, e as marcas de BR7.3 e BR6.3 por `rowMark`.
  - **`src/ui-kit/QuickAdd/`:** a escolha de "de quem é" no lugar da de split.
  - **`src/app/(app)/lancamentos/[id]/EditScreen.tsx` e `page.tsx`:**
    - a escolha;
    - o aviso de reconfirmação;
    - [Confirmar] e [Recusar] para a pessoa nomeada, com a revisão num campo oculto;
    - [Fica só minha], [Dividir] e [Apagar] para quem lançou um recusado, com "só este mês" e "este e os próximos" numa série.

    (BR9.2; BR3.4, BR4.1, BR5.3)
  - **`src/app/(app)/inicio/TransactionList.tsx` e `TransactionRow`:** as marcas em texto (BR7.3).

  `data-testid` em todo elemento interativo.
- [x] **Step 17. Testes das telas (depois do Step 16).**
  - **Componentes, com Vitest e Testing Library:**
    - `OwnershipChoice`: cada estado e o teclado;
    - `EditScreen`: as ações por papel, o aviso e o CONFLICT;
    - `QuickAdd`;
    - `TransactionRow`: as marcas.

    Os testes de `SplitModeSection` saem, e os de `HomeScreen`, `States` e `TransactionRow` passam a usar `ownership`.
  - **Ponta a ponta, em `e2e/u3-ownership/`** (Chromium Pixel 7, `pt-BR`, axe, duas contas num organizador compartilhado):
    - `record-member.spec.ts`: registrar Só de [nome] e ver a marca dos dois lados (AC2.1.x);
    - `confirm.spec.ts`: confirmar e ver a Divisão sem o gasto; recusar (AC2.2.x);
    - `refused.spec.ts`: Fica só minha, Dividir e Apagar (AC2.2.x);
    - `reconfirm.spec.ts`: editar o valor de um confirmado, ver o aviso e o gasto voltar a esperar (AC2.3.x);
    - `exit.spec.ts`: a pessoa nomeada sai e o gasto fica recusado com a marca da saída (BR6.1, BR6.3);
    - `keyboard.spec.ts`: o registro e a resposta só com o teclado, com o axe em cada estado (NFR6.3).
  - **Ajustar os ponta a ponta que hoje usam "Dividida/Individual"** para "De quem é": `e2e/u6/split.spec.ts`, `e2e/u6/leave.spec.ts`, `e2e/u6/a11y-keyboard.spec.ts`, `e2e/u7/delete-account.spec.ts`, `e2e/u1-income/split.spec.ts`, `e2e/u2-income/split.spec.ts` e `e2e/support/income-split.ts`.
  - **Ajustar os de integração que gravam `split_mode`** para gravar `ownership`: `tests/integration/support/income-split.ts`, `tests/integration/u6/*` e os de `u1-income`, `u2-income` e `u7` listados pela busca. `split_mode` fica só em `bridge.test.ts` e `migration.test.ts`.

  Rodar.

### Publicação e documentação

- [x] **Step 18. Documentos de operação.**
  - `docs/operacao/observabilidade.md`: os três códigos, a consulta `route like 'transaction.%'` por `outcome` e a leitura de `conflict` e `unexpected` (NFR7.15).
  - `docs/operacao/volta-atras.md`: a seção "De quem é e confirmação (U3)". Ela diz que voltar o código funciona pela ponte; que os gastos Só de [nome] aparecem como Individual para o código anterior; que uma edição do modo pelo código anterior limpa a pessoa nomeada e a confirmação, por isso a volta deve ser curta; e que a migração nunca é revertida (NFR10.7).
- [x] **Step 19. Rodar `npm run verify` inteiro** e corrigir o que falhar, sem baixar o piso de 80%.

## Assumptions

Nenhuma. Cada coluna, check, índice, função, gatilho e texto do plano vem de uma destas fontes:
- `entities.md` e `rules.md`;
- os requisitos e o desenho não funcionais de U3: `confirmation_revision`, os índices parciais, `app.decide_confirmation`, `app.ledger_write_context` e o `grant update (ownership, owner_membership_id)`;
- `interaction-spec.md`.

A assinatura de `app.answer_expense_confirmation` segue o desenho não funcional. `p_answer` usa os valores `confirmed` e `refused` do contrato 12.

## Arquivos da pessoa que o plano muda

Pela regra dos arquivos que já existiam, só `docs/operacao/observabilidade.md` e `docs/operacao/volta-atras.md` (Step 18). Cada mudança vem de um requisito. `contract-summary.md` (Step 1) é um registro desta intenção.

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
