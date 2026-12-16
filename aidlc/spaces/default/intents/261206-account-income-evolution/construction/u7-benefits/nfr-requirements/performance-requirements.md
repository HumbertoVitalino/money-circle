# Requisitos de desempenho — U7 (VR/VA e textos legais)

**Entradas:**
- o desenho funcional de U7: F2, F4, F6, F9 e "Mudanças nos contratos";
- NFR1 de `requirements`;
- os requisitos de desempenho de U4 a U6: NFR1.39, NFR1.40, NFR1.51 e NFR1.58 a NFR1.62.

Os requisitos de U1 a U6 continuam valendo. **Decisão:** as metas seguem as de U6.

**Volume de referência de U7:**
- uma pessoa com dois benefícios;
- 36 meses de uso, com 40 gastos pagos com benefício por mês, em três organizadores;
- 24 recargas por benefício;
- 200 pessoas de fundo, com o mesmo perfil.

| ID | Requisito | Como é verificado | Origem |
|---|---|---|---|
| NFR1.65 | `app.my_benefit_balances()` e `app.my_benefit_usage()` respondem em até 100 ms (p95) no banco local com o volume de referência. | Teste de integração de desempenho, 30 rodadas depois de 3 de aquecimento, como em U6. | NFR1, BR1.2, BR1.7 |
| NFR1.66 | As consultas das duas leituras e da soma da Divisão sem os gastos pagos com benefício não fazem `Seq Scan` em `app.transaction`. **Decisão:** índice parcial em `paid_with_benefit_id` onde não é nulo, com a data. | Teste de plano (`EXPLAIN`) com o volume de referência, como NFR1.39 e NFR1.51. | NFR1, BR1.2, BR2.3 |
| NFR1.67 | Lançar recarga, cadastrar, arquivar e apagar recarga respondem em até 300 ms (p95), com uma ida ao banco por ação. | Teste de integração de desempenho. | NFR1 |
| NFR1.68 | Lançar um gasto pago com benefício faz no máximo uma conferência a mais que um gasto comum (`isMyActiveBenefit`) e continua em até 300 ms (p95). | Teste de integração de desempenho do registro de gasto. | NFR1, BR2.1 |
| NFR1.69 | R14 fica utilizável em até 3 s com 4G simulado, com o volume de referência. A página lê os benefícios e o uso do mês numa ida ao servidor, com `Promise.all`. | `e2e/u7-benefits/performance.spec.ts`. | NFR1, F6 |
| NFR1.70 | O bloco "VR/VA" do painel fica no seu `Suspense` e não piora o LCP do painel: continua até 3.000 ms, mediana de 3 medidas (NFR1.40). | Lighthouse do painel no `verify` e no `conferir`. | NFR1, FR8.8, BR1.8 |
