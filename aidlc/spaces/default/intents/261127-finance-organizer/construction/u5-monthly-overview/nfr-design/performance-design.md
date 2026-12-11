# Desenho de Desempenho — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U5; `functional-spec.md`; `contract-summary`.

| Requisito | Como |
|---|---|
| NFR1.17 (início) | O carregamento do início, que já garante o mês e lê a primeira página (U1, U4), soma `getMonthTotals` na mesma transação da pessoa. Uma ida ao servidor, três consultas baratas sobre o índice por organizador e data |
| NFR1.18 (Resumo) | Uma transação: `ensureMonth` de cada um dos 6 meses (a consulta barata da U4 quando já gravados), depois `getMonthTotals`, `getMonthExpensesByCategory` e `getMonthlyTotals` do intervalo, e `getCategoryNames` dos ids que vieram. O cálculo dos percentuais é em memória sobre no máximo dezenas de linhas |
| NFR1.19 (seletor) | O seletor da U3 abre com a lista e pede os saldos depois, pelo ponto de extensão `OrganizerSwitcherBalanceSlotV1`. No servidor, uma transação: para cada organizador da pessoa, `ensureMonth` do mês atual e uma única consulta agrupada por organizador, `getMonthTotalsByOrganizer` (operação nova do Ledger, ver `logical-components.md`) |
| NFR1.20 (exportação) | Lê o primeiro e o último mês com lançamento por `getTransactionMonthRange` (operação nova do Ledger), depois `listTransactionsForExport` em janelas de 60 meses. Monta o texto em memória e responde de uma vez. Com 10.000 linhas, o arquivo tem cerca de 1 MB. A meta de 8 s fica abaixo do tempo máximo de 10 s das funções da Vercel no plano gratuito; se o teste passar de 8 s, o desenho volta para gerar em partes |
