# Desenho de Desempenho — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U6; `functional-spec.md`; `contract-summary`.

| Requisito | Como |
|---|---|
| NFR1.21 (aba Divisão) | Uma transação: `ensureMonth` (U4), a própria renda e a preferência, e `app.month_split`, que lê rendas pelo índice por organizador e mês e o total por `app.split_expense_total` sobre o índice por organizador e data. O cálculo das cotas roda no banco só para montar a resposta filtrada; a mesma regra existe no SharedKernel e um teste confere que as duas dão o mesmo resultado |
| NFR1.22 (salvar renda) | Uma inserção ou alteração com `on conflict` por participação e mês |
| NFR1.23 (saída com congelamento) | `app.freeze_split_on_exit` lê de uma vez as rendas do organizador e os totais dos meses candidatos, e grava os congelados e as cotas em duas instruções em lote |
| NFR2.5 (caminho mínimo) | A seção "Dividida / Individual" vem marcada e não pede toque |
