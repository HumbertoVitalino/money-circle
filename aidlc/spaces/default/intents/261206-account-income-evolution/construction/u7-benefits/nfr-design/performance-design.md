# Desenho de desempenho — U7 (VR/VA e textos legais)

**Entradas:** `performance-requirements.md` de U7 (NFR1.65 a NFR1.70), `security-design.md` desta pasta e o desenho de desempenho de U6.

| ID | Solução | Por quê |
|---|---|---|
| NFR1.65 | `app.my_benefit_balances()` e `app.my_benefit_usage()` partem dos no máximo dois benefícios ativos da pessoa e leem `app.transaction` pelo índice de NFR1.66. O teste de desempenho fica em `tests/integration/u7-benefits/performance.test.ts`, com o volume de referência semeado por um ajudante em `tests/integration/support/`. Ele faz 30 rodadas depois de 3 de aquecimento e mede o p95. | A soma é pequena: 40 gastos por mês, 36 meses. |
| NFR1.66 | `create index transaction_paid_with_benefit_idx on app.transaction (paid_with_benefit_id, occurred_on) where paid_with_benefit_id is not null`.<br>`create index recurring_series_paid_with_benefit_idx on app.recurring_series (paid_with_benefit_id) where paid_with_benefit_id is not null`, para o arquivamento.<br>O teste de plano faz `EXPLAIN (format json)` das duas leituras e confere que não há `Seq Scan` em `app.transaction`. `app.my_share_inputs` só ganha `and t.paid_with_benefit_id is null` e mantém o seu plano, que o teste de NFR1.51 já confere. | O índice parcial só tem as linhas pagas com benefício e quase não ocupa espaço. |
| NFR1.67 | Uma ida ao banco por ação:<ul><li>**cadastrar:** um INSERT;</li><li>**renomear:** um UPDATE;</li><li>**arquivar e restaurar:** a chamada da função;</li><li>**lançar recarga:** um INSERT, com releitura só quando há conflito de chave;</li><li>**apagar recarga:** um DELETE.</li></ul> | O mesmo padrão das ações de U6. |
| NFR1.68 | No registro de gasto, a conferência `isMyActiveBenefit(benefitId)` é um SELECT pela chave primária, feito só quando há Pago com. O gatilho faz a mesma conferência no banco, também pela chave primária. | Uma consulta a mais, pequena. |
| NFR1.69 | `src/app/(app)/vr-va/page.tsx` lê os benefícios e o uso do mês com `Promise.all` (`listBenefits` e `getUsage`). O histórico de recargas abre só quando a pessoa pede. A medida fica em `e2e/u7-benefits/performance.spec.ts`, com 4G simulado. | F6. |
| NFR1.70 | O bloco "VR/VA" do painel fica no seu próprio `Suspense` e `BlockErrorBoundary`, com o esqueleto do UiKit. Ele lê só `my_benefit_balances`. O Lighthouse do painel, no `verify` e no `conferir`, continua com o mesmo limite. | NFR1.40. |
| NFR1.1, NFR1.40 | As metas gerais de U1 a U6 continuam valendo. | — |
