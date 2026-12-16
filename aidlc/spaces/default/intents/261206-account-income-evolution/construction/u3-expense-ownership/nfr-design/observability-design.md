# Desenho de observabilidade — U3 ("de quem é" e confirmação)

**Entradas:** `observability-requirements.md` de U3 (NFR7.13 a NFR7.16), `docs/operacao/observabilidade.md` e o registrador de hoje (`src/platform/`).

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR7.13 | O registrador tem uma lista fechada de códigos de rota. Ela muda assim:<br>- `transaction.split_mode` sai e entra `transaction.ownership`, usado também por Fica só minha e Dividir;<br>- entram `transaction.confirm` e `transaction.refuse`.<br>O código anterior, se voltar, continua registrando `transaction.split_mode`, e a consulta de operação aceita os dois. | Um código por ação, e nenhum `unknown`. |
| NFR7.14 | O caso de uso traduz os erros do banco: 22023 vira VALIDATION, 42501 vira NOT_FOUND, 40001 e 40P01 viram CONFLICT e qualquer outro vira UNEXPECTED. O handler grava `outcome` em minúsculas: `ok`, `validation`, `not_found`, `conflict` ou `unexpected`. | É o mapa de erros que o projeto já usa. |
| NFR7.15 | `docs/operacao/observabilidade.md` ganha:<br>- os três códigos;<br>- a consulta dos logs da Vercel por `route like 'transaction.%'`, agrupada por `outcome`;<br>- a leitura esperada: `conflict` alto em `transaction.confirm` indica gastos editados durante a resposta, e `unexpected` acima de zero é investigado.<br>Sem painel e sem alerta novos, como hoje. | A operação continua manual, nos planos gratuitos. |
| NFR7.16 | `onMembershipEndedLedger` não registra nada próprio. A linha da saída (`membership.leave`, `membership.remove` e `account.delete`, as de hoje) continua sendo a única, e a contagem que a função devolve não sai em log. | Não revela quantos gastos uma pessoa tinha. |
