# Resumo do código — U7 (VR/VA e textos legais)

O plano aprovado foi feito por dois desenvolvedores, em sequência. O primeiro fez os Steps 1 a 5, 7, 8 e 10 e os registrou no commit `e631f58`. O segundo fez os Steps 6, 9 e 11 a 20 na árvore de trabalho, ainda sem commit. Este resumo, `traceability.json` e `source-manifest.json` são o Step 20.

## Arquivos

### Criados

- **Módulo `src/benefits/`:**
  - `contracts/`: `benefits-port.v1.ts` (a `BenefitsPortV1`) e `benefits-port.contract.ts`, o conjunto de testes de contrato que roda contra o dublê em memória e contra o banco;
  - `domain/`: `benefit.ts`, `recharge.ts` e `usage.ts`, com os seus testes;
  - `application/`: `benefits-port.ts`, `on-account-deleted.ts` e os testes `benefits-port.test.ts` e `logging.test.ts`;
  - `infrastructure/`: `benefit-repository.ts` e `benefit-errors.ts`.
- **Banco:**
  - `supabase/migrations/20261211023306_u7_benefits.sql`, só com acréscimos:
    - as tabelas `app.benefit` e `app.benefit_recharge`, com RLS ligada e forçada;
    - a coluna `paid_with_benefit_id` em `app.transaction` e `app.recurring_series`, com o índice parcial;
    - o gatilho `app.check_paid_with_benefit` (`zz_paid_with_benefit_guard`);
    - as leituras restritas `app.my_benefit_balances` e `app.my_benefit_usage`;
    - `app.archive_benefit`, `app.restore_benefit` e `app.delete_my_benefits_on_account_deletion`;
    - os GRANTs por coluna;
  - o snapshot do drizzle-kit em `supabase/migrations/meta/`.
- **Servidor e telas:**
  - `src/app/_server/benefits-use-cases.ts`;
  - `src/app/(app)/vr-va/`, a tela R14:
    - `page.tsx`, `error.tsx`, `BenefitsScreen.tsx` e `BenefitsDialogs.tsx`;
    - `benefits-handlers.ts` e `actions.ts`, com os testes;
    - `BenefitsScreen.test.tsx`;
  - `src/ui-kit/PaidWithField/`, com o campo "Pago com" e o seu teste;
  - `src/app/(app)/painel/benefits-block.test.tsx`.
- **Textos legais:**
  - `src/account/legal/privacy-policy/2026-12-v2.md`, a política nova, ainda em rascunho para revisão do dono;
  - `src/account/legal/seed-versions.test.ts`.
- **Semente:** `scripts/seed-reference-versions.mjs` e o seu `.d.mts`, com as versões aceitas pela conta de teste.
- **Testes:**
  - de integração, em `tests/integration/u7-benefits/` (14 arquivos), com os ajudantes `tests/integration/support/benefits.ts` e `benefits-volume.ts`;
  - ponta a ponta, em `e2e/u7-benefits/`: `benefits.spec.ts`, `legal.spec.ts`, `a11y-keyboard.spec.ts` e `performance.spec.ts`.

### Alterados

- **Ledger:**
  - `contracts/ledger-port.v2.ts` ganhou `PaidWithBenefitV2` e `TransactionRecord.paidWithBenefit`;
  - `domain/transaction-rules.ts` e `application/` (`record-transaction.ts`, `edit-transaction.ts`, `change-ownership.ts`, `ledger-port.ts` e `ledger-refused.ts`) tratam o Pago com, com o novo teste `paid-with.test.ts`;
  - `infrastructure/` (`transaction-repository.ts`, `recurring-series-repository.ts` e `ledger-errors.ts`) grava, lê e mascara a marca;
  - `application/category-usage.test.ts` foi ajustado.
- **PersonalBalance:** `domain/expense-lines.ts` leva a marca para as linhas de gasto. Os testes `expense-lines.test.ts` e `summary-use.test.ts` foram ajustados.
- **Plataforma:**
  - `db/schema.ts` tem as tabelas e colunas novas;
  - os eventos ficam em `events/catalog.asyncapi.yaml`, `registry.ts` e `catalog.test.ts`;
  - `log/logger.ts` restringe as rotas `benefits.*` a `benefitId` e `rechargeId`, e `log/observe.ts` ganhou esses dois campos em `LogFields`.
- **Servidor:**
  - `_server/use-cases.ts`: `HomeData.benefits` e `activeBenefitsOf`;
  - `_server/ledger-use-cases.ts`: os benefícios no contexto do painel e na edição;
  - `_server/personal-balance-use-cases.ts`: `ExpenseLineView.paidWith`;
  - `_server/legal-documents.ts`: `whatChanged`.
- **Ações e mensagens:**
  - `(app)/actions.ts` e `ledger-actions.ts` aceitam `paidWithBenefitId` (zod `uuid`) e revalidam `/vr-va`;
  - `app-handlers.ts` e `ledger-handlers.ts` repassam a marca, com testes novos em `ledger-handlers.test.ts`;
  - `messages.ts` tem os textos de VR/VA e os motivos de recusa.
- **Telas existentes:**
  - `inicio/HomeScreen.tsx` e `inicio/TransactionList.tsx`;
  - `painel/ExpenseLines.tsx` (o gasto pago com benefício aparece sem sinal de menos e com a marca);
  - `painel/PanelQuickAdd.tsx`, `painel/blocks.tsx` (o novo `BenefitsBlock`) e `painel/page.tsx` (o bloco no seu `BlockErrorBoundary` e `Suspense`);
  - `lancamentos/[id]/EditScreen.tsx`;
  - `antes-de-comecar/BeforeYouStartScreen.tsx`, que mostra o que mudou na política.
- **Design system:**
  - `QuickAdd/QuickAdd.tsx` e `form-context.ts`: o Pago com, a trava em Só minha e o cartão escondido;
  - `OwnershipChoice/OwnershipChoice.tsx`: `lockedBy`;
  - `TransactionRow/TransactionRow.tsx`: a marca VR, VA ou VR/VA, sem "conta na Divisão";
  - `BottomNav/destinations.ts`: `/vr-va` fica no Painel.
- **Acesso:** `src/proxy.ts` protege `/vr-va` e cobra o aceite.
- **Textos legais:** `src/account/legal/catalog.ts` registra a versão `2026-12-v2` da política, em vigor desde `2026-12-10`, com `whatChanged`.
- **Dublês:** `src/testing/in-memory.ts` (`InMemoryBenefits` e a marca no Ledger em memória) e `src/testing/ledger-harness.ts`.
- **Testes existentes:**
  - `tests/integration/support/mirror.ts` copia benefícios e marcas para os testes de equivalência;
  - `tests/integration/u1/rls.test.ts` e `u4/atomic.test.ts` conhecem as tabelas novas;
  - `tests/integration/u7/repositories.test.ts` usa as versões atuais do catálogo;
  - `src/monthly-overview/application/export-transactions.test.ts` confere que a exportação não tem a marca.
- **Entrega:**
  - `scripts/seed-dashboard-reference.mjs` registra o aceite das versões atuais e cria o "VR (referência)" com uma recarga;
  - `e2e/homologacao/entrega.spec.ts` confere o bloco "VR/VA" e abre `/vr-va`.
- **Operação** (sob "Intenção 261206, U7: VR/VA"):
  - `docs/operacao/volta-atras.md`;
  - `docs/operacao/observabilidade.md`;
  - `docs/operacao/liberacao.md`.

## Decisões e desvios do plano

Do primeiro desenvolvedor (Steps 1 a 5, 7, 8 e 10):

1. `private.balance_on_transaction` foi recriada para incluir `paid_with_benefit_id`, porque trocar só a marca precisa invalidar o saldo (BR2.6).
2. `ensure_series_month` copia a marca da série só enquanto a pessoa autora da série continua membro ativo.
3. A regra de que só a pessoa autora marca deixa passar o `on delete set null` da chave estrangeira quando o benefício antigo já não existe.
4. O mascaramento da marca para os outros membros é feito por uma busca pela chave primária sob RLS, depois de ler as linhas, e não por um left join.
5. O UPDATE da edição só manda `paid_with_benefit_id` quando ele vem na chamada, mas sempre manda valor, data e descrição.
6. Há um motivo de recusa novo, `paidWith.changeFirst`.
7. `manage-recurring.ts` e `share-lines.ts` não precisaram mudar.
8. O zod da porta só valida a forma da chamada de recarga.
9. `TransactionRecord.paidWithBenefit` é obrigatório e já vem mascarado. O identificador cru `RecurringSeriesRecord.paidWithBenefitId` fica dentro do Ledger.

Do segundo desenvolvedor (Steps 6, 9 e 11 a 20):

10. Há uma rota a mais, `benefits.list`, para as leituras da página e do bloco do painel. Ela segue a mesma restrição de campos das outras rotas `benefits.*`.
11. `LogFields` ganhou `benefitId` e `rechargeId`.
12. `TransactionItem.paidWithBenefit` e `ExpenseLineView.paidWith` foram acrescentados para levar a marca até a lista e o painel.
13. O espelho dos testes de equivalência copia benefícios e marcas.
14. Os testes de desempenho medem 30 vezes, depois de 3 aquecimentos, como os de U6.
15. Há um arquivo de apoio novo, `tests/integration/support/benefits-volume.ts`, com o volume de referência.
16. O botão [Lançar gasto] em R14 (F4.1) ficou fora do primeiro build, porque o Step 13 não o pedia. A revisão do código apontou a lacuna (Major 2), e ele foi construído depois dela:
    - cada benefício ativo tem o botão;
    - o botão abre o mesmo registro rápido do (+) do painel (`PanelQuickAdd` com a propriedade `launch`), com o benefício já escolhido no Pago com;
    - o organizador é escolhido no formulário;
    - os testes estão em `PanelQuickAdd.test.tsx`.
17. Sem um benefício escolhido, o "Onde gastei" mostra o primeiro benefício ativo, com o VR antes do VA.
18. `activeBenefitsOf` esconde o "Pago com" quando a leitura dos benefícios falha, como fazem os cartões.
19. `OwnershipChoice` ganhou `lockedBy`, para travar o "De quem é" em Só minha com a frase ligada por `aria-describedby`.
20. O catálogo ganhou o campo `whatChanged`, e "Antes de começar" mostra o que mudou na política (F8.2). O plano não citava esse campo.
21. A política v2 cita a Brevo como provedor de email, e não a Resend, conforme a seção 3 de `docs/operacao/ambientes.md`. O dono do produto precisa revisar.
22. As versões da semente ficam num módulo separado, `scripts/seed-reference-versions.mjs`, porque `seed-dashboard-reference.mjs` roda assim que é importado. Assim o teste de unidade compara as versões sem rodar a semente.
23. `tests/integration/u7/repositories.test.ts` foi mudado de `"2026-12-v1"` fixo para `currentVersions(new Date())`. A v2 entrou em vigor em 2026-12-10, e três testes falharam com o valor fixo.
24. A edição mostra o "Pago com" só para a pessoa autora e fora de compras parceladas. Os outros membros veem o texto "Pago com VR/VA".
25. **Corrida entre marcar uma série e arquivar o benefício** (revisão do código, Major 1). Foi corrigida na própria migração de U7, que ainda não foi aplicada em nenhum ambiente:
    - o gatilho lê o benefício com `for share` quando a escrita põe uma marca nova, e assim espera um arquivamento em andamento e vê o `archived_at`;
    - as ocorrências geradas pelo mês ficam sem essa trava, para não inverter a ordem benefício → série de `archive_benefit`;
    - `ensure_series_month` só copia a marca de um benefício que não está arquivado, e o dublê em memória faz o mesmo;
    - dois testes novos em `concurrency.test.ts`.
26. `tests/integration/u6-savings/migration.test.ts` passou a desconsiderar as linhas das migrações posteriores a U6 (as que citam `benefit` e as três funções recriadas por U7). O motivo é que `supabase migration up` aplica todas as migrações pendentes, inclusive a de U7.
27. Uma correção nos testes de `PaidWithField.test.tsx`, a troca de espaços comuns por `\s` nas expressões de moeda, foi feita com `sed -i`, contra a regra de editar arquivos só pelas ferramentas de arquivo. O resultado foi conferido pelos testes e pelo Prettier.

## Testes

Comandos rodados no Git Bash, nos caminhos do trabalho (o `npm run verify` inteiro não foi rodado porque falta memória nesta máquina):

- `npx tsc --noEmit`: sem erros.
- `npx eslint --max-warnings=0` nos arquivos tocados: sem erros nem avisos.
- `npx prettier --check` nos arquivos tocados: 12 arquivos estavam fora do formato e foram formatados com `prettier --write`. A conferência seguinte passou.
- `npx vitest run --project unit` (o projeto de unidade inteiro): 202 arquivos, 2.180 testes, todos passando.
- `npx vitest run --project integration tests/integration/u7-benefits tests/integration/u7 tests/integration/u5-cards/equivalence.test.ts tests/integration/u4-balance`: 41 arquivos, 429 testes, todos passando. Isso inclui os testes de equivalência de U4 e U5 que usam o espelho alterado.
- Sensor de rastreabilidade: passou, sem lacunas.

Testes novos por camada:

- **Unidade:**
  - o domínio e a aplicação de Benefits;
  - o Pago com no Ledger (`paid-with.test.ts`);
  - as ações e os handlers de VR/VA;
  - o catálogo, as versões da semente e "Antes de começar";
  - o proxy, os destinos do menu e a exportação.
- **Componentes:**
  - `BenefitsScreen.test.tsx` (11 testes) e `PaidWithField.test.tsx` (7);
  - `benefits-block.test.tsx` (5);
  - `TransactionRow.test.tsx` (4 novos) e `ExpenseLines.test.tsx` (2 novos).
- **Integração** (`tests/integration/u7-benefits/`):
  - esquema, RLS e isolamento;
  - funções restritas, pago com e mascaramento;
  - saldo e equivalência com o TypeScript;
  - concorrência, recargas, exclusão de conta e migração sobre dados existentes;
  - planos (`EXPLAIN`) e desempenho no volume de referência.

## Testes escritos e não executados nesta etapa

- **Ponta a ponta, `e2e/u7-benefits/` (4 arquivos):** não rodaram. Um `next start` deste projeto, iniciado fora desta etapa (PID 16984, desde 2026-12-10 09:53), ocupa a porta 3000 e serve um build anterior a U7. Localmente, o Playwright reaproveita o servidor que já está na porta (`reuseExistingServer`), então testaria o código antigo. Um `npm run build` trocaria o `.next` desse servidor, e esta etapa só pode parar os processos que ela mesma inicia. Para rodá-los: pare esse servidor e rode `npx playwright test e2e/u7-benefits`. Eles também rodam no CI, pelo `npm run verify`. Por isso, as linhas da rastreabilidade que apontam para eles (AC6.3.3, BR3.3, NFR1.69 e NFR6.9) ainda não têm execução.
- **`e2e/homologacao/entrega.spec.ts`:** roda só pelo `deliver.yml`, contra a homologação publicada, depois do merge em `develop`.
- **`scripts/seed-dashboard-reference.mjs` contra um banco:** a semente recusa qualquer usuário que não seja `postgres.<ref da homologação>`, então não roda no banco local. Foi conferida com `node --check`, e o teste `seed-versions.test.ts` compara as suas versões com o catálogo.

## Problemas em aberto

- **Voltar o código depois da v2 prende contas em "Antes de começar".** O proxy compara o aceite mais recente (`findLatest`, por `accepted_at`) com as versões atuais. Se o código voltar para antes de U7, quem aceitou a v1 e a v2 tem como último aceite a v2, que o código anterior não reconhece. Essa pessoa fica presa em "Antes de começar". `docs/operacao/volta-atras.md` traz o SQL de contorno: copiar os aceites para `private.policy_acceptance_u7_rollback` e apagar as linhas da v2 de quem também tem a v1. A recomendação é mudar a regra para "existe um aceite das versões atuais", numa entrega futura.
- **A política v2 é um rascunho.** O dono do produto precisa revisá-la antes da liberação: o provedor de email, as regiões e os prazos de retenção. Depois, precisa tirar o comentário de revisão do topo. Isso está na lista de `docs/operacao/liberacao.md`.
- **Ponta a ponta e semente:** ver a seção anterior.
