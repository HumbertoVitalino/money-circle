# Resumo do Código — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Entradas:** `code-generation-plan.md` (Steps 1–14 concluídos) e `unit-test-instructions.md`.

## Arquivos criados ou alterados

A lista completa está em `source-manifest.json`. Por área:

| Área | Arquivos |
|---|---|
| Banco | `supabase/migrations/20261203025558_u4_ledger.sql` (gerada), `supabase/migrations/20261203025700_u4_ledger_security.sql` (à mão), `supabase/migrations/meta/`, `src/platform/db/schema.ts` |
| SharedKernel | `src/shared-kernel/month-ref.ts`, `src/shared-kernel/money.ts` (`splitCents`) e os testes |
| Ledger | `src/ledger/domain/` (`transaction-rules`, `recurring-rules`, `installment-rules`), `src/ledger/application/` (registrar, desfazer, editar, excluir, recorrentes, porta, reação a `OrganizerDeleted`), `src/ledger/infrastructure/` (lançamentos, séries, compras, limpeza) |
| Account | `src/account/domain/card.ts`, `src/account/application/` (`account-port`, `manage-cards`, `on-account-deleted`), `src/account/infrastructure/card-repository.ts` |
| Plataforma | `src/platform/events/registry.ts`, `src/platform/log/logger.ts` e `observe.ts`, `src/proxy.ts` (`/lancamentos` protegido) |
| Servidor | `src/app/_server/use-cases.ts`, `src/app/_server/ledger-use-cases.ts`, `src/app/(app)/ledger-actions.ts`, `ledger-handlers.ts`, `actions.ts`, `app-handlers.ts`, `messages.ts`, `src/app/(app)/perfil/cartoes/actions.ts` e `card-handlers.ts` |
| Telas | `src/ui-kit/QuickAdd/` (`QuickAdd.tsx`, `form-context.ts`, `sections.tsx`), `src/ui-kit/CardDialog/`, `TransactionRow`, `Toast`, `ConfirmDialog`, `registrations/u4.ts`; `src/app/(app)/inicio/`, `src/app/(app)/lancamentos/[id]/` (T6), `src/app/(app)/perfil/cartoes/` (T9), `src/app/(app)/perfil/recorrentes/` (T11) |
| Testes | `tests/integration/u4/` (10 arquivos), `tests/integration/support/ledger.ts`, `e2e/u4/` (5 arquivos), `e2e/support/ledger.ts`, `src/testing/in-memory.ts`, `src/testing/ledger-harness.ts` |
| Documentação | `docs/operacao/observabilidade.md` (códigos novos e aviso de `month.ensure` acima de 500) |

## Decisões de implementação

- **"Este e os próximos" (BR15.4)** altera a própria série a partir do mês editado (valor, categoria, descrição e dia) e regrava as ocorrências daquele mês em diante. A regra pedia outra coisa: encerrar a série naquele mês e começar uma nova. Motivo: a série nova precisa ter a mesma autora, e as regras de acesso só deixam inserir série em nome de quem registra; a divisão literal pediria uma quinta função restrita, que o plano não tem. O resultado visível de AC2.10.1 é o mesmo: os meses anteriores ficam intactos e o fim e o último mês gravado se mantêm. Por isso `day_of_month` entrou nos privilégios de alteração de `recurring_series`, e a tela T11 mostra a série com o início original.
- **`installment_purchase.kind`**, fixo em `expense`, faz parte da chave composta de categoria de despesa que o plano pede.
- **Meses** são gravados como texto `YYYY-MM`, com restrição de formato, o mesmo `MonthRef` do código.
- **Troca de cartão de uma compra:** um gatilho `SECURITY INVOKER` (`app.check_purchase_card_change`) só deixa trocar para um cartão da própria pessoa. O esvaziamento por `on delete set null` só passa com a marca de exclusão da conta.
- **A política de inserção** de `installment_purchase` também confere que `closing_day_used` é o fechamento do cartão.
- **`app.write_installments`** recalcula `first_installment_month` no banco.
- **Ajustes 1 a 5 do plano**, aplicados como escritos:
  - a marca `on` de exclusão da conta;
  - `app.delete_organizer_categories` recriada;
  - o assinante "Ledger (U4)" com o código em `src/account/`;
  - os códigos novos do registrador;
  - `created_at` na série e na compra.
- **Registros e métricas:**
  - o registro aparece como `transaction.record`;
  - mudar o nome ou o dia de fechamento de um cartão aparece como `card.rename`.
- **Encerrar uma série** abre um diálogo com seletor de mês, na tela de recorrentes.
- **`getCardClosingDay`** responde `NOT_FOUND` para cartão arquivado.
- **Intervalos longos:** os totais de vários meses e a exportação recusam intervalos de 120 meses ou mais.
- **Lista do mês:** continua lendo só a tabela de lançamentos. O "N" de "n/N" é buscado depois, pela chave primária, para manter o plano de consulta da U1.
- **Linha da lista:** virou um link para a edição. Ela não leva `aria-label`, para o nome acessível ser o texto visível; o axe da U1 acusava `label-content-name-mismatch`.

## Testes

Todos rodaram, com o Supabase local no Docker.

| Comando | Resultado |
|---|---|
| `npx vitest run --project unit src/ledger src/account src/shared-kernel` (antes das mudanças) | 103 testes, todos passaram |
| Integração do banco (Step 4) | 59 testes, todos passaram |
| Integração de repositórios e cartões (Step 7) | 11 testes, todos passaram |
| Unidade (Step 9) | 221 testes, todos passaram |
| Integração de eventos e atomicidade | 6 testes, todos passaram |
| Integração do servidor | 5 testes, todos passaram |
| Unidade de manipuladores e registrador | 61 testes, todos passaram |
| Unidade de servidor e telas (comando de `unit-test-instructions.md`) | 66 testes, todos passaram |
| `npx playwright test e2e/u4`, `e2e/u1/minimal-path.spec.ts` e `e2e/u3/switch.spec.ts` | 11 testes, todos passaram |

**`npm run verify`:** passou nas 7 etapas, com 573 testes de unidade, 302 de integração e 31 de ponta a ponta. A cobertura ficou em 87,8% de linhas, acima do piso de 80%, que não foi alterado.

**Testes escritos mas não executados aqui:** nenhum. O CI do GitHub ainda não rodou esta unidade: ele roda no pull request.

## Desvios do plano

- **BR15.4:** feita como a decisão acima conta.
- **Testes da U1 à U3** ajustados ao comportamento novo:
  - `tests/integration/u1/rls.test.ts`: as tabelas novas, e um não membro que agora altera e apaga zero linhas;
  - `tests/integration/u1/server.test.ts`: a rota da métrica;
  - `HomeScreen.test.tsx`, `QuickAdd.test.tsx` e `States.test.tsx`: a mensagem de falha, o retorno do registro e os itens do Perfil.
- **Teste de plano de consulta:** `tests/integration/u4/repositories.test.ts` usa 30.000 lançamentos de outro organizador e espalha os 10.000 do organizador por três anos. Com tudo concentrado, a janela de 6 meses cobria quase a tabela inteira, e o planejador escolhia a leitura sequencial.

## Depois da revisão

- **BR15.4:** a pessoa decidiu manter "este e os próximos" como foi construído (a série alterada a partir do mês).
- **Atomicidade de "este e os próximos" (NFR9.18):** as três gravações já rodavam na mesma transação da pessoa, mas uma falha esperada na última, que devolve "não encontrado", deixaria as duas primeiras gravadas. `editTransaction` agora lança `ForwardEditInterruptedError` quando a última gravação falha depois que a série foi alterada, e a transação inteira é desfeita. Há dois testes novos em `src/ledger/application/edit-transaction.test.ts`: os 11 testes desse arquivo passaram, e a formatação, o lint e os tipos também.

## Pontos de atenção

- **Teste intermitente da U1:** `HomeScreen.test.tsx` ("loads 50 more") estourou o tempo limite de 5 s uma vez na suíte completa. Depois passou sozinho e em três rodadas seguidas.
- **`scripts/seed-demo.mjs`:** aparece como não rastreado no working tree. Não foi criado por esta unidade.
