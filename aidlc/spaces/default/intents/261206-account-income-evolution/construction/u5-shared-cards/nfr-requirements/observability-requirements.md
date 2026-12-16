# Requisitos de observabilidade — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- o desenho funcional de U5: `rules.md` (BR4.1, BR8.3) e `functional-spec.md` (F2 a F12);
- NFR7 de `requirements`;
- `docs/operacao/observabilidade.md` e os requisitos de observabilidade de U1 a U4, que continuam valendo.

A observabilidade continua a de hoje: uma linha estruturada por ação, lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U5 acrescenta códigos e um erro de conferência. Os registros seguem NFR7.22: nunca valores nem nomes.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR7.23 | Cada ação nova tem o seu código. Os códigos são: `card.create`, `card.update`, `card.archive`, `card.restore`, `card_share.invite`, `card_share.answer` (com `accepted` verdadeiro ou falso), `card_share.cancel`, `card_share.end` (com o motivo), `card_share.auto_end`, `invoice.read`, `invoice_payment.record`, `invoice_payment.delete`, `invoice_transfer.record` e `invoice_transfer.delete`. Um pagamento ou repasse repetido pela mesma chave sai com `replayed` verdadeiro. | Teste do registrador: os códigos saem como estão, e nenhum campo tem centavos, nome de cartão ou de pessoa. | BR8.3, NFR7, Q3 |
| NFR7.24 | Uma fatura que não fecha é um defeito visível. | Quando a conferência de NFR3.34 falha, o servidor registra `outcome` `unexpected` com o código `invoice.sum_mismatch`, o identificador do cartão e o mês, sem valores. A tela mostra o erro do bloco. Teste do handler com o caso forçado nos dublês. | BR4.1, NFR3.34 |
| NFR7.25 | Os resultados distinguem engano, ausência, conflito e defeito. | `outcome` é `ok`, `validation` (valor, data no futuro, cartão arquivado), `not_found` (sem acesso, pessoa não elegível), `conflict` (convite já existente ou já respondido) ou `unexpected`. Teste dos handlers com cada caso. | BR1.4, BR2.1 a BR2.3, BR5.1, BR6.3, NFR7 |
| NFR7.26 | A operação sabe consultar as ações novas. | `docs/operacao/observabilidade.md` ganha os códigos, a consulta `route like 'invoice%'` com a taxa de `unexpected` e a consulta de `invoice.sum_mismatch`. Sem painel e sem alerta novos. | NFR7 |
