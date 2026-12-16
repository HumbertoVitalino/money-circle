## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Prior findings
None. (This is iteration 1.)

### New findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | `src/personal-income/application/on-account-deleted.ts` (header comment); `supabase/migrations/20261206151733_u1_income_profile.sql` (nenhuma função `app.delete_my_income_on_account_deletion`); `code-summary.md` > Desvios do plano | O contrato 15 do `contract-summary.md` atribui a U1 a função restrita `app.delete_my_income_on_account_deletion()` (security definer, só chamável com `app.account_deleting` ligado, apaga só linhas de `auth.uid()`) e diz que U2 acrescenta a ela os ajustes e as rendas avulsas. A migração não a cria. A reação a `AccountDeleted` apaga por `delete from app.income_source` com RLS, sem a trava de `app.account_deleting`. O comentário do código remete a "the code-generation report", mas nenhum dos 12 desvios do `code-summary.md` registra isso. Um contrato compartilhado, de que U2 depende, foi mudado em silêncio. | Ou criar a função do contrato 15 (com teste de integração: 42501 fora da exclusão de conta, apaga só as linhas da própria pessoa) e usá-la na reação, ou registrar o desvio como o 13º em `code-summary.md` e propor a mudança do contrato 15 (dono: U1) para que U2 saiba onde estender. | New |
| R-02 | Major | `tests/integration/u1-income/performance.test.ts`; `traceability.json` > NFR1.6 (alvo: a migração) | NFR1.6 exige "teste de plano com 10 membros, 20 fontes por membro e 24 mudanças por fonte, depois de `VACUUM ANALYZE`: nenhuma leitura sequencial nas tabelas de fontes e de valores". O teste de desempenho prepara exatamente esse volume e roda `vacuum analyze`, mas nenhum teste de `tests/integration/u1-income/` faz `EXPLAIN` nem verifica `Seq Scan` (as unidades anteriores têm `explainOf`). O rastreio marca NFR1.6 como OK apontando só para a migração, que cria os índices, mas não os prova. | Acrescentar o teste de plano (`explain` de `app.month_split`, da lista de fontes e do valor em vigor, sem `Seq Scan` em `income_source` nem `income_source_amount`), reaproveitando o volume de `performance.test.ts`, e apontar o rastreio de NFR1.6 para ele. | New |
| R-03 | Minor | `supabase/migrations/20261206151733_u1_income_profile.sql` > passo 10 (`DROP TABLE "app"."monthly_income" CASCADE`) | `CASCADE` apagaria sem aviso qualquer objeto que ainda dependesse da tabela (view, política, gatilho esquecido). O passo 9 já retira o gatilho e a função, e o teste de catálogo de `migration.test.ts` passou, mas o `CASCADE` esconde uma dependência esquecida em vez de falhar. | Trocar por `DROP TABLE` sem `CASCADE`, para que uma dependência esquecida desfaça a migração (BR4.3: "qualquer erro desfaz a migração inteira"). | New |
| R-04 | Note | `code-summary.md` > Desvio 1 (NFR1.7) | A contagem de 10 instruções exclui as conferências internas de chave estrangeira (`SELECT ... FOR KEY SHARE`), que crescem com meses e membros (o teste prova que crescem). O teste é honesto e confere o teto de 10 e a igualdade entre 3 e 36 meses e entre 2 e 10 membros; o desempenho de NFR1.4 (menos de 1 s, 36 meses, 10 membros) é o que limita o custo real. O próprio resumo pede a confirmação da pessoa. | A pessoa confirma no gate que "instruções" de NFR1.7 são as da função, sem as verificações de chave estrangeira. | New |
| R-05 | Note | `code-summary.md` > Desvios 2 a 12; `src/testing/in-memory.ts` | Julguei os desvios 2 a 12 e os aceito: 2, 3 e 4 são de organização de arquivos; 5 e 6 cumprem BR4.1 (o domínio recusa com `kind.expenseOnly`, o banco recusa pelo check); 7 (`no-income` antes de `no-consent`) não contradiz nenhuma regra escrita (BR2.2 não ordena os motivos); 8 e 11 são de tela e de ajudante de teste; 9 está coberto pelos testes de integração do mês de criação (NFR1.8); 10 tem cobertura de unidade e integração; 12 é uma oscilação de tempo de U2 numa máquina carregada, sem mudança de meta. | Nenhuma ação. | New |
| R-06 | Note | `traceability.json` | Todos os alvos OK existem como arquivos. 22 deles não trazem o ID literal no texto (por exemplo AC1.2.1, NFR1.6, NFR4.1, BR2.6); conferi à mão os de maior risco: NFR4.1 (`vercel.json` com `gru1`), NFR10.2 e NFR10.3 (docs e modelo de PR) e NFR1.5 estão corretos; só NFR1.6 (R-02) não é demonstrado pelo alvo. | Nenhuma ação além de R-02. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `aidlc engine sensor fire traceability` (traceability.json) | passed | A estrutura está válida; os alvos existem. A prova de conteúdo foi feita à mão (R-02, R-06). |
| Conferência dos alvos OK de `traceability.json` | Nenhum alvo ausente; 2 IDs N/A (AC7.1.3 e AC7.2.2) com a unidade dona | Sem alvo falso. NFR1.6 só aponta para a migração (R-02). |
| `npx vitest run --project integration` de `freeze`, `rls`, `privileges`, `migration`, `month-split` e `concurrency` em `tests/integration/u1-income` (rodado por mim, com `db reset` e todas as migrações reaplicadas) | 6 arquivos, 54 testes passaram | A migração aplica do zero; os três casos e as quatro recusas de BR2.7, a marca de BR5.6, os privilégios de NFR2.2 e a concorrência de BR2.8 se sustentam. Os testes de congelamento e de privilégio afirmam o comportamento real (códigos SQLSTATE, linhas gravadas, `has_function_privilege`), não passariam com uma implementação vazia. |
| Leitura da migração contra BR4.3, BR2.7, BR2.8, BR5.6, NFR2.1 a NFR2.3 | Conforme | Ordem de BR4.3 respeitada (entradas, categorias, consentimentos, checks, tabelas novas com RLS enable e force, corpos trocados, gatilho e função, tabela antiga). Trava `for no key update`; ordem `auth.users` (`lock_my_account`, fora da função) → vínculo (`for update`) → perfis por id crescente. `person_month_incomes` sem `execute` para nenhum papel. Sem ponto flutuante: `bigint`, `numeric` com `div` exato. |
| Execução de `performance`, `equivalence`, e2e e cobertura | Não rodei (e2e e cobertura esgotam a memória; sem necessidade para o veredito) | Cito as execuções do orquestrador: Playwright 59 passaram; Vitest 1629 passaram, linhas 88,36% (piso de 80% mantido). |

### Summary
O código de U1 é sólido: a migração segue BR4.3, BR2.7, BR2.8 e BR5.6, a trava e a ordem de travas estão certas, e os testes de integração afirmam de verdade o comportamento (54 passaram na minha execução). Dois pontos impedem o READY: a função restrita do contrato 15 que U1 deveria entregar não existe e o desvio não foi declarado (R-01), e falta o teste de plano de NFR1.6 (R-02).

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| - | - | - | No findings | No action required | Resolved |
