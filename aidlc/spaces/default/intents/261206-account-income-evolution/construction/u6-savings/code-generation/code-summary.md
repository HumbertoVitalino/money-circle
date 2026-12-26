# Resumo do código — U6 (caixinhas)

Os Steps 1 a 18 do plano aprovado estão feitos. O Step 19 é este resumo, com `traceability.json` e `source-manifest.json`.

## Arquivos

### Criados

- **Módulo `src/savings/`:**
  - `contracts/`: `savings-port.v1.ts` e `savings-port.contract.ts`, o conjunto de testes de contrato;
  - `domain/`: `savings-box.ts` e `movement.ts`, com os seus testes;
  - `application/`: `savings-port.ts`, `on-account-deleted.ts` e os testes `savings-port.test.ts` e `logging.test.ts`;
  - `infrastructure/`: `savings-repository.ts` e `savings-errors.ts`.
- **Banco:**
  - `supabase/migrations/20261210114600_u6_savings.sql`, com as tabelas `app.savings_box` e `app.savings_movement`, os CHECKs, os índices, a RLS forçada, os privilégios por coluna, o gatilho `app.savings_box_limit_guard` com trava por pessoa, as funções `app.savings_invest`, `app.savings_redeem`, `app.delete_savings_movement` e `app.delete_my_savings_on_account_deletion`;
  - o snapshot do drizzle-kit em `supabase/migrations/meta/`.
- **Servidor e telas:**
  - `src/app/_server/savings-use-cases.ts`;
  - `src/app/(app)/investimentos/`: `page.tsx`, `error.tsx`, `SavingsScreen.tsx`, `SavingsDialogs.tsx`, `savings-handlers.ts`, `actions.ts`, com os testes;
  - `src/app/(app)/painel/savings-block.test.tsx`.
- **Testes:**
  - de integração, em `tests/integration/u6-savings/` (9 arquivos), com os ajudantes `tests/integration/support/savings.ts` e `savings-volume.ts`;
  - ponta a ponta, em `e2e/u6-savings/`: `savings.spec.ts`, `a11y-keyboard.spec.ts` e `performance.spec.ts`.

### Alterados

- **PersonalBalance:**
  - `investedCents` e `redeemedCents` vêm dos movimentos do mês;
  - `getTotalWealth` soma as caixinhas e recusa outro mês com `month.notCurrent`;
  - `MonthComputation` ganhou `closings`.
- **Plataforma:**
  - "Savings (U6)" entra depois de "PersonalBalance (U4)" em `registry.ts` e no catálogo AsyncAPI;
  - o registrador aceita `boxId` e `movementId`, só nas rotas `savings.*`;
  - `schema.ts` ganhou as duas tabelas.
- **UiKit:**
  - `PersonBalanceCard` ganhou `totalWealthCents`, opcional;
  - `StartingWealthForm` ganhou a frase das caixinhas;
  - `/investimentos` marca "Painel" na barra inferior.
- **Painel:** o bloco "Investimentos", em `Suspense` e `BlockErrorBoundary`.
- **Dublês em memória:** caixinhas e movimentos com as mesmas regras e códigos do banco.
- **Entrega:** a semente das duas caixinhas de referência e o ponta a ponta de homologação.
- **Operação:** as seções U6 de `volta-atras.md`, `observabilidade.md` e `liberacao.md`.
- **`e2e/u4-balance/wealth.spec.ts`:** a descrição acessível do patrimônio mudou com a frase nova.
- **`tests/integration/u1/rls.test.ts`:** o catálogo de RLS passa a contar `savings_box`, com leitura, inclusão e alteração, e `savings_movement`, só com leitura. O primeiro CI do PR #13 falhou só nesse teste, que esperava 27 tabelas e achou 29.

## Decisões e desvios do plano

1. **Teto de caixinhas e idempotência**, os dois achados da revisão do desenho técnico:
   - o gatilho usa `pg_advisory_xact_lock` por pessoa antes de contar;
   - as funções travam a caixinha antes de procurar a chave e tratam `unique_violation` relendo a linha.
2. **zod:** a validação fica nos handlers; a porta valida pelo domínio.
3. **`deleteMovement`:** recebe também o `boxId`.
4. **`outcome` dos registros:** segue os códigos que o projeto já usa (`VALIDATION`, `NOT_FOUND`, `CONFLICT`), em maiúsculas, em vez das minúsculas citadas em NFR7.28.
5. **Teste de migração:** compara a estrutura do banco antes e depois e não roda de novo os testes de U1 a U5. A suíte inteira do CI roda U1 a U5 sobre o banco migrado.
6. **Ações de cada caixinha:** são botões na própria linha, não um menu.
7. **Frase das caixinhas** ("Não conte o que está nas caixinhas…"): só entrou no formulário do Perfil, porque a tela de boas-vindas não tem mais o campo de patrimônio.
8. **Patrimônio total no painel:** é calculado como `closingCents + getBoxesTotal()`, para não recalcular o mês.
9. **Datas:** uma data impossível (2026-02-30) é recusada.
10. **Valor da caixinha e histórico não se reconciliam:** "Atualizar valor" grava `current_value_cents` direto, pela RLS e pelo privilégio de coluna (BR1.7, NFR2.39). Por isso a soma das aplicações menos os resgates não precisa bater com o valor atual, e isso é intencional: o valor acompanha rendimentos e perdas que o app não registra (achado menor da revisão do código).
11. **Instruções de testes:** `unit-test-instructions.md` cita um `createInMemoryServices()` que não existe. Os testes usam os dublês e o harness que `src/testing/` já tem.

## Testes

| Comando | Resultado |
|---|---|
| `npx vitest run --project unit` (savings, personal-balance, log, events, investimentos, painel, UiKit tocados) | 31 arquivos, 306/306 |
| `npx vitest run --project integration tests/integration/u6-savings` | 9 arquivos, 76/76 |
| `npx tsc --noEmit` | passa |
| `npx eslint <alterados> --max-warnings=0` | passa |
| `npx prettier --check <alterados>` | passa |
| `npm run build` | passa; `/investimentos` aparece entre as rotas |
| `npx playwright test e2e/u6-savings e2e/u4-balance/wealth.spec.ts` | 7/7 |
| Regressões `u4-balance/dashboard`, `welcome`, `usability`, `u5-cards/cards` | passam |

Desempenho, medido no banco local com o volume de referência:

| Medida | p95 | Meta |
|---|---|---|
| `getMonthlyMovements` | 35,4 ms | 100 ms |
| Ações | de 21 a 35 ms | 300 ms |
| Primeira página do histórico | 26,5 ms | 300 ms |

O histórico de 1080 movimentos foi lido em 22 páginas, sem repetição nem buraco.

## Testes escritos e não executados nesta etapa

- **`e2e/homologacao/entrega.spec.ts` e a parte das caixinhas em `scripts/seed-dashboard-reference.mjs`:** só rodam no `deliver.yml`, contra a homologação, com os segredos de lá. Do script, só a sintaxe foi conferida.
- **Suíte completa com cobertura (`npm run verify`):** não rodou nesta máquina, porque da última vez a memória acabou. O piso de 80% é conferido no Build and Test e no CI do pull request.
