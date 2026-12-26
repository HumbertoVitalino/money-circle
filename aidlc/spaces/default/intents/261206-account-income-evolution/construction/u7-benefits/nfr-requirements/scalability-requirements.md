# Requisitos de escalabilidade — U7 (VR/VA e textos legais)

**Entradas:**
- o desenho funcional de U7, em especial BR1.1 e BR1.5;
- NFR1 de `requirements`;
- os requisitos de escalabilidade de U6 (NFR1.63 e NFR1.64).

| ID | Requisito | Como é verificado | Origem |
|---|---|---|---|
| NFR1.71 | O espaço de U7 cabe no plano gratuito.<ul><li>No máximo dois benefícios ativos por pessoa (BR1.1).</li><li>Uma recarga ocupa menos de 200 bytes.</li><li>Mil pessoas ativas, com duas recargas por mês cada, gastam menos de 5 MB por ano.</li><li>A coluna nova do gasto ocupa 16 bytes só nas linhas pagas com benefício.</li></ul>**Decisão:** sem teto de benefícios arquivados por pessoa, porque arquivar é raro. | Estimativa revista na conferência mensal do tamanho do banco (`docs/operacao/observabilidade.md`). | NFR1, BR1.1 |
| NFR1.72 | O histórico de recargas é paginado por chave `(recharged_on, id)`, com 50 por página, como o histórico das caixinhas. | Teste de integração: 120 recargas lidas em 3 páginas, sem repetir nem pular nenhuma. | NFR1, BR1.5 |
