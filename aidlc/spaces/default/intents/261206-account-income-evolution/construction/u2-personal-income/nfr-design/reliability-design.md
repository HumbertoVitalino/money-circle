# Desenho de confiabilidade — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- `reliability-requirements.md` (NFR3.8 a NFR3.13, NFR10.4 e NFR10.5) e `tech-stack-decisions.md` de U2;
- `functional-spec.md` (F2 a F8) e `rules.md` (BR1.7, BR1.8, BR1.10, BR2.4, BR4.3, BR4.4) de U2;
- o evento `AccountDeleted` e os contratos 1, 11 e 15 de `contract-summary`;
- o desenho de confiabilidade de U1.

Como em U1, não há chamada a serviço externo. A confiabilidade vem de transações curtas, de uma trava por pessoa e de escritas que podem ser repetidas.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR3.8 | `saveMonthIncome` valida todas as linhas no domínio antes de escrever. A primeira inválida devolve `VALIDATION` com o índice da linha, sem abrir escrita. Um erro do banco no meio (por exemplo, a fonte apagada por outra aba) sobe e desfaz a transação de `withPersonTransaction`. | Validar primeiro evita metade das escritas; a transação cobre o resto. |
| NFR3.9 | A trava do perfil (`lockMine`, `for no key update`) é tomada no começo do salvar e só é solta no fim da transação. O congelamento toma as travas dos membros em ordem de id antes de ler as rendas (U1). Os dois se serializam por pessoa. | Mesmo mecanismo de NFR3.5. |
| NFR3.10 | `insert into app.income_one_off ... on conflict (person_id, idempotency_key) do nothing returning *`. Sem linha devolvida, um `select` pela chave devolve a entrada que já existe. A chave é um `crypto.randomUUID()` gerado quando R5 abre e mantido nas tentativas. | Dois envios em paralelo dão uma linha; a restrição única decide. |
| NFR3.11 | A ordem de `AccountDeleted` não muda (Organizers antes de PersonalIncome). Os `delete` novos ficam dentro da função de U1, na mesma transação. | Tudo ou nada sem passo novo. |
| NFR3.12 | `setEnd` do repositório ganha, na mesma transação e depois da trava, `delete from app.income_source_adjustment where source_id = $1 and month > $novoFim`. | Nenhum ajuste fica fora da vigência da fonte (BR1.10). |
| NFR3.13 | R4 e R5 mantêm os campos no erro e oferecem [Tentar de novo], como os formulários de U1. A chave de R5 fica num `useState` inicializado uma vez. | Repetir não duplica. |
| NFR10.4 | A migração `supabase/migrations/<horário>_u2_income_adjustments.sql` é um arquivo só, aplicado numa transação pelo `supabase db push`, nesta ordem. **1.** Cria as tabelas, os índices e as políticas. **2.** Faz `create or replace` de `app.person_month_incomes`, com a mesma assinatura e o mesmo tipo de retorno, só trocando o valor em vigor por `coalesce(ajuste, valor padrão)` (desvio D-01). **3.** Faz `create or replace` de `month_split`, `freeze_split_on_exit` e `delete_my_income_on_account_deletion`, com as mesmas assinaturas. O `create or replace` mantém os privilégios de U1. **4.** Cria `my_month_split_targets` com os privilégios de NFR2.9. Nenhuma função é solta. Dois testes de integração aplicam a migração sobre os dados de U1 e do zero. O teste de catálogo de NFR2.10 e o teste das assinaturas rodam depois de todas as migrações. | A publicação anterior continua funcionando, porque nenhuma assinatura muda, e nenhum privilégio corre o risco de se perder. |
| NFR10.5 | `docs/operacao/volta-atras.md` ganha uma seção "Migração dos ajustes e avulsas (U2)". Voltar o código pela Vercel deixa as tabelas novas, que o código de U1 ignora. A prontidão com renda zero volta ao comportamento de U1 só com uma migração nova. Sem backup antes do merge (Q2 de NFR Requirements). | O caminho de volta fica escrito. |

## Desvio dos requisitos

**D-01 — sem coluna `has_source`; nenhuma função é solta.** Os requisitos (NFR10.4 e "Prontidão com renda zero" em `tech-stack-decisions.md`) previam soltar e recriar `app.person_month_incomes` com uma coluna `has_source`. A leitura da função de U1 mostra que isso não é preciso. Ela agrupa por pessoa e mês as fontes que valem no mês, porque o `generate_series` de cada fonte vai do início ao fim dela.

**O corpo novo de `app.person_month_incomes`** (mesma assinatura):
- O `cross join lateral` do valor padrão em vigor passa a `left join lateral (...) a on true`.
- Entra `left join app.income_source_adjustment adj on adj.source_id = s.id and adj.month = m.month_start::date`.
- A soma passa a `sum(coalesce(adj.amount_cents, a.amount_cents, 0))::bigint`.

Assim, a linha depende só da vigência da fonte, e não da existência de um valor padrão (R-02 da revisão):
- a pessoa tem uma linha num mês se, e só se, tem fonte vigente nele;
- com todas as fontes ajustadas para zero, a linha vem com `income_cents = 0`;
- sem fonte vigente, não vem linha.

U1 já garante que toda fonte tem valor desde o mês de início: ele é gravado junto com a fonte, e o servidor não tem método que apague um valor sozinho. O `0` do `coalesce` só protege contra um banco que fuja disso. Um teste de integração confere essa garantia depois das operações de fonte de U1 e de U2.

**A prontidão em `app.month_split`** (BR3.6). Os passos, na ordem das CTEs de U1:
1. Na CTE `b`, entram `(i.person_id is not null) as has_source` e `ready = has_source and a.consent_accepted_at is not null`. Sai a condição `income_cents > 0`.
2. A consulta final lê também `max(f.income_sum)` para `v_income_sum`.
3. O `status` passa a ser `'missing'` quando `v_missing > 0` ou `v_income_sum = 0`. Senão, segue `'no-split'` ou `'complete'`, como em U1.
4. `missingReason` passa a ser:
   - `'no-income'` quando `not f.has_source`;
   - `'no-consent'` quando tem fonte e não consentiu, mesmo com renda zero;
   - `'no-income'` para todos quando `f.missing = 0 and f.income_sum = 0`;
   - `null` nos outros casos.
5. `reported` passa a `f.ready and f.income_sum > 0`.
6. `proportionBasisPoints` e `shareCents` só saem com `f.missing = 0 and f.income_sum > 0`.

**A prontidão no congelamento.** A CTE `lines` de `app.freeze_split_on_exit` ganha `(i.person_id is not null) as has_source`. A CTE `ready` passa a `having bool_and(l.has_source and l.consent_accepted_at is not null) and sum(l.income) > 0`. Um mês com soma zero não congela, e a divisão por `income_sum` continua segura.

**As sobras com renda zero.** As sobras de centavos e de pontos-base vão para quem tem `rank <= share_left`, com `rank` ordenado por renda decrescente. A sobra é menor que o número de membros com renda maior que zero. Então quem tem renda zero, que fica por último, nunca recebe centavo nem ponto-base: fica com 0% e cota zero.

**Testes novos de integração** (`tests/integration/u2-income/month-split.test.ts` e `freeze.test.ts`):
- um membro ajustado para zero e os outros com renda: estado `complete`, 0% e cota zero para ele, e as cotas somam o total;
- todos ajustados para zero: estado `missing`, `no-income` para todos e nenhuma proporção;
- membro ajustado para zero sem consentimento: `no-consent`;
- membro sem fonte vigente: `no-income`, como em U1;
- congelamento: um mês com um membro em zero congela com cota zero, e um mês com soma zero não congela.

O teste de equivalência (NFR8.6) cobre os mesmos cenários contra o dublê.

O objetivo dos requisitos fica atendido pelos mesmos testes:
- a função informa se há fonte vigente, sem dizer quantas (BR3.6);
- os privilégios de NFR2.10 continuam (teste de catálogo);
- as assinaturas não mudam (teste de catálogo).

Ficam de fora o `drop` e o risco de perder um `revoke`. Isso também resolve a observação R-04 da revisão dos requisitos, sobre a redação do passo 2 de NFR10.4.

## Falhas e o que a pessoa vê

| Falha | Comportamento |
|---|---|
| Linha inválida em R4 | Nada gravado; mensagem no campo da linha; valores mantidos |
| Fonte apagada em outra aba durante o salvar | Nada gravado; R4 recarrega o mês |
| Erro de rede ao salvar R4 ou R5 | Campos mantidos e [Tentar de novo]; R5 repete com a mesma chave |
| Erro ao encerrar uma fonte | Nem o fim nem a limpeza dos ajustes são gravados |
| Falha da migração na publicação | A parte "migrar" do `deliver.yml` fica vermelha e a publicação não acontece |
