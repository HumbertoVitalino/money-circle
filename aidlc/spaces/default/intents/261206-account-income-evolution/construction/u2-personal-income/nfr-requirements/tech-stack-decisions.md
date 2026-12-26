# Decisões de stack — U2 (ajuste do mês e entrada avulsa)

**Entradas:** `functional-spec.md` e `rules.md` de U2, NFR3, NFR6 e NFR8 de `requirements`, contratos 1, 11 e 15 de `contract-summary`, `technology-stack` e as decisões de stack de U1.

A stack não muda: Next.js, TypeScript `strict`, Supabase (PostgreSQL), Drizzle, Vitest, Playwright com axe, shadcn/ui e os tokens do Orçabeto. As decisões de U1 continuam valendo.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Onde ficam os ajustes | Tabela `app.income_source_adjustment` com chave primária `(source_id, month)` e cascata a partir da fonte | Um ajuste por fonte e mês (BR1.3); a chave já é o índice de NFR1.15 | Uma coluna de ajuste na tabela de valores, que misturaria "a partir de" com "só este mês" |
| Onde ficam as avulsas | Tabela `app.income_one_off` com índice `(person_id, received_on)` e chave única `(person_id, idempotency_key)` | BR2.4, NFR1.15 | Guardar as avulsas como lançamentos, que a migração de U1 limitou a gastos (NFR2.6) |
| Salvar R4 | Um caso de uso `saveMonthIncome` numa transação da pessoa, com a trava uma vez e um `upsert` ou `delete` por linha | BR1.8, NFR1.18 | Uma chamada por linha, que deixaria o salvar pela metade |
| Valor do mês com ajuste | `coalesce(ajuste, valor padrão em vigor)` no SQL de `app.person_month_incomes` e a mesma regra pura no domínio | BR1.5; teste de equivalência | Gravar o valor do mês já resolvido, que duplicaria o dado |
| Prontidão com renda zero | `app.person_month_incomes` é solta e recriada, com os `revoke` reaplicados, para devolver também `has_source`. `month_split` e `freeze_split_on_exit` decidem a prontidão por `has_source` e pela soma maior que zero (NFR10.4). | BR3.6. A função recriada é interna e só funções SQL a chamam; as funções que o código chama não mudam de assinatura. | Tratar renda zero como "sem fonte", que contradiz FR5.3. Uma segunda função ao lado da antiga, que deixaria uma função morta no banco. |
| Divisões afetadas | Função `app.my_month_split_targets` em SQL, no módulo IncomeSplit, chamada pela porta de leitura da Divisão | BR3.5; o dado junta vínculo, consentimento e mês congelado e não pode trazer renda | Montar a lista no servidor com várias leituras, que exigiria abrir dados de outros membros |
| Telas | `MonthIncomeDialog` (R4) com o `Dialog` do shadcn/ui e o formulário de avulsa (R5) com os campos de dinheiro e de data que já existem | Consistência com o design system | — |
| Testes | Vitest, Testing Library, integração contra o Supabase local e Playwright com axe | Já estão no `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR6.2 | A seção "Entradas do mês", R4 e R5 atendem WCAG 2.1 AA e funcionam por teclado. "Ajustado" e os avisos de recálculo, de congelamento e de 0% são ditos em texto, ligados ao botão Salvar por `aria-describedby`. Os diálogos devolvem o foco ao fechar. | O axe no Playwright não acha violação AA, e um teste ajusta um mês, desfaz e lança uma avulsa só com o teclado. | NFR6, BR5.2, BR5.3 |
| NFR8.5 | `src/testing/in-memory.ts` ganha os ajustes, as avulsas, o salvar em lote, a prontidão de BR3.6 e a lista de Divisões afetadas. | Os testes de unidade que usam os dublês passam, e o teste que compara o dublê com o banco passa com ajustes e com renda zero. | NFR8, team.md (Testing Posture) |
| NFR8.6 | A soma do mês com ajustes (BR1.5) e a prontidão com renda zero (BR3.6) têm testes de equivalência TypeScript/SQL. | Os testes rodam no `npm run verify`. | NFR8, BR1.5, BR3.6 |
