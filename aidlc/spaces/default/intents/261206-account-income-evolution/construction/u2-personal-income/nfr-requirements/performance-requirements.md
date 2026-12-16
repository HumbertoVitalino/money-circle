# Requisitos de desempenho — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- o desenho funcional de U2: `functional-spec.md` (F1 a F8) e `rules.md` (BR1.1 a BR5.3);
- NFR1 de `requirements`;
- contratos 1, 11 e 15 de `contract-summary`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`;
- a resposta Q1 de `nfr-requirements-questions.md`.

As metas de U1 (NFR1.1 a NFR1.9) continuam valendo e passam a ser medidas também com ajustes. As de baixo acrescentam o que U2 traz.

**Como as metas de servidor são medidas:** como em U1. No teste de integração, contra o Supabase local do `npm run verify`, fazemos 10 execuções de aquecimento e 100 medidas, depois de `VACUUM ANALYZE`. O p95 é o 95º menor tempo das 100.

**Volume de referência de U2 (Q1):**
- a pessoa medida tem 20 fontes abertas e 20 encerradas, cada uma com 24 mudanças de valor e um ajuste em cada um dos últimos 120 meses;
- ela tem 50 entradas avulsas por mês durante 120 meses, ou seja, 6.000;
- ela está em 10 organizadores compartilhados.

O produto não limita as avulsas.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.10 | R4 abre rápido. | `getMonthIncome` de um mês e `app.my_month_split_targets` do mesmo mês respondem juntos em até 300 ms no servidor em 95% das vezes, com o volume de referência. | NFR1, F1, BR3.5, Q1 |
| NFR1.11 | Salvar R4, lançar e excluir uma avulsa respondem rápido. | `saveMonthIncome` com 20 linhas, `addOneOff` e `removeOneOff` respondem em até 300 ms no servidor em 95% das vezes, com o volume de referência e incluindo a trava da pessoa. | NFR1, F2, F4, F5, BR1.8 |
| NFR1.12 | Os totais por mês, que o saldo de U4 vai ler, respondem rápido. | `getMonthlyIncomeTotals` de 12 meses responde em até 300 ms no servidor em 95% das vezes, com o volume de referência. O plano lê as avulsas por varredura do índice `(person_id, received_on)` limitada ao intervalo dos 12 meses, e não lê avulsas fora dele (até 600 linhas com o volume de referência). Isso é conferido no teste de plano de NFR1.15. | NFR1, BR2.6, Q1 |
| NFR1.13 | A aba Divisão continua na meta de U1 com ajustes. | `app.month_split` continua em até 400 ms em 95% das vezes (NFR1.1), com o volume de U1 mais um ajuste em cada um dos últimos 36 meses de cada fonte. | NFR1, BR3.1 |
| NFR1.14 | O congelamento continua na meta de U1 com ajustes. | O congelamento continua acrescentando até 1 s à saída (NFR1.4), com o volume de NFR1.13. | NFR1, BR3.4 |
