# Desenho de observabilidade — U6 (caixinhas)

**Entradas:**
- `observability-requirements.md` de U6 (NFR7.28 e NFR7.29) e `security-requirements.md` (NFR7.27);
- `docs/operacao/observabilidade.md` e o registrador de hoje (`src/platform/log/`), que grava em JSON os campos `correlationId`, `route`, `outcome`, `durationMs` e `errorType`.

| ID | Solução | Por quê |
|---|---|---|
| NFR7.27, NFR7.28 | **Ações do servidor:** cada uma de R13 passa pela `handle(route, schema, run)` de hoje, com as rotas `savings.create`, `savings.rename`, `savings.update_value`, `savings.archive`, `savings.restore`, `savings.invest`, `savings.redeem` e `savings.delete_movement`. As leituras `savings.list` e `savings.movements` registram só em erro, como as leituras de U4 e U5.<br>**Resultados:** `outcome` sai do `Result` do caso de uso.<br>**Erros inesperados:** `errorType` é o nome da classe (`SavingsWriteFailed`, `SavingsReadFailed`), sem mensagem do banco.<br>**Teste do registrador:** `src/savings/application/logging.test.ts` passa por cada rota e confere que nenhuma linha tem nome de caixinha nem número com mais de 3 dígitos fora de `durationMs`. | NFR7. |
| NFR7.29 | Nada muda em `balance.summary_save_failed`. A recusa `redeem.aboveValue` sai como `outcome: "validation"`, e o código de detalhe vai só para a tela. | Medir sem expor valores. |

**Conferência da entrega da fatia 3:** contar as linhas `savings.*` com `outcome: "unexpected"` nos registros da Vercel em homologação, no passo de conferência de `docs/operacao/observabilidade.md`. O alvo é zero.
