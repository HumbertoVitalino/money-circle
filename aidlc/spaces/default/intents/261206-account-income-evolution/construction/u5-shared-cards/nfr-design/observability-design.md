# Desenho de observabilidade — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `observability-requirements.md` de U5 (NFR7.23 a NFR7.26) e `security-requirements.md` (NFR7.22);
- `src/platform/log/logger.ts` (a lista fechada de rotas e campos) e `docs/operacao/observabilidade.md`;
- `reliability-design.md` de U5 (`invoice.sum_mismatch` e `idempotency.mismatch`).

A observabilidade continua a de hoje: uma linha JSON por ação, nos logs da Vercel, consultada pelas buscas de `docs/operacao/observabilidade.md`. Não há painel, alerta nem rastreamento novo.

| ID | Solução | Por quê |
|---|---|---|
| NFR7.23 | As rotas de NFR7.23 entram na lista fechada do registrador. Os campos permitidos para elas são `cardId`, `month`, `outcome`, `replayed`, `accepted` e `endReason`; qualquer outro campo é descartado pelo registrador, como hoje. `card_share.auto_end` é registrado pela reação a `MembershipEnded`, com o `cardId` e o motivo, sem a pessoa. | Só códigos e identificadores (NFR7.22). |
| NFR7.24 | O erro P0003 de `app.card_invoice` e a conferência do domínio são mapeados para `outcome: 'unexpected'` com `code: 'invoice.sum_mismatch'`. A tela mostra o erro do bloco com [Tentar de novo]. | Uma fatura que não fecha é defeito, nunca número na tela. |
| NFR7.25 | O mapa de erros do Cards vai de SQLSTATE para resultado: 42501 → `not_found`, P0002 → `not_found`, 23505 → `conflict`, 22023 → `validation` (com o código `idempotency.mismatch`, `card.archived` ou `date.future`), e qualquer outro → `unexpected`. A porta devolve o `Result` de hoje, e o handler registra o `outcome`. A leitura dos convites recebidos (`app.my_card_invites`) entra na leitura de Pendências que já existe e segue o mesmo mapa. | Separa engano, ausência, conflito e defeito. |
| NFR7.26 | `docs/operacao/observabilidade.md` ganha a tabela de códigos de U5 e duas buscas: `route like 'invoice%' and outcome = 'unexpected'` (taxa por dia) e `code = 'invoice.sum_mismatch'`. | A operação acha os problemas da fatura com o que já usa. |
