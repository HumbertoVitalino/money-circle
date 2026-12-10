# Desenho de desempenho — U6 (caixinhas)

**Entradas:**
- `performance-requirements.md` de U6 (NFR1.58 a NFR1.62);
- `functional-spec.md` de U6 (F1, F3 a F8);
- `security-design.md` desta pasta (índices de `app.savings_movement` e `app.savings_box`);
- o desenho de desempenho de U4 e U5: o resumo guardado (ADR-012), os blocos do painel em `Suspense` e a medida do Lighthouse.

| ID | Solução | Por quê |
|---|---|---|
| NFR1.58 | **`getMonthlyMovements(from, to)`** faz uma consulta só, com a sessão (RLS):<ul><li>`select month, sum(amount_cents) filter (where kind = 'invest') as invested_cents, sum(amount_cents) filter (where kind = 'redeem') as redeemed_cents from app.savings_movement where person_id = auth.uid() and month between $from and $to group by month`;</li><li>a soma em `bigint` volta como texto e é convertida com a conferência de inteiro seguro de U4;</li><li>os meses sem movimento entram com zero.</li></ul>**Uso pelo PersonalBalance:** chama a porta uma vez por cálculo, só a partir do primeiro mês sem resumo guardado, como as leituras de U4. | O índice `(person_id, month)` responde à consulta. Com o resumo, o cálculo normal lê poucos meses. |
| NFR1.59 | Cada ação faz uma ida ao banco:<ul><li>aplicar, resgatar e apagar: uma chamada de função;</li><li>criar, renomear, atualizar o valor, arquivar e restaurar: um INSERT ou UPDATE com `returning`.</li></ul>Depois da ação, a tela revalida com `revalidatePath` em `/investimentos` e `/painel`, sem esperar a releitura para responder. | Poucas idas ao banco, como em U5. |
| NFR1.39, NFR1.51, NFR1.60 | **Índices:** os de `security-design.md`. O teste de plano (`tests/integration/u6/plans.test.ts`) roda com o volume de referência e falha se o plano de `getMonthlyMovements` ou o da primeira página do histórico tiver `Seq Scan` em `app.savings_movement`. | Mesma conferência de U1 a U5. |
| NFR1.61 | **R13:** é uma página do servidor (`src/app/(app)/investimentos/page.tsx`) que lê numa ida só, com `Promise.all`, as caixinhas, o saldo do mês atual e o patrimônio total. O topo e a lista chegam juntos. O histórico de uma caixinha é lido só quando ela é aberta (`listBoxMovements`, 50 por página). **Medida:** o teste ponta a ponta `e2e/u6/performance.spec.ts` mede a página utilizável em até 3 s com 4G simulado, como `e2e/u3/switch.spec.ts`. | O padrão das telas de U4 e U5. |
| NFR1.62 | **Bloco "Investimentos" do painel:** um componente de servidor dentro de `Suspense`, com o esqueleto do bloco, como "Cartões" de U5. Ele lê `listMyBoxes` (só a contagem e o total das não arquivadas) e `getTotalWealth` do mês atual. **Medida:** o Lighthouse do painel de `scripts/lighthouse-dashboard.mjs` continua dentro de 3.000 ms no `verify` e na homologação. | Um bloco lento não segura o painel (NFR1.40). |
| NFR1.1, NFR1.40, NFR1.57 | As metas gerais de U1 a U5 continuam. U6 não muda o caminho crítico do painel além do bloco novo em `Suspense`. | — |
