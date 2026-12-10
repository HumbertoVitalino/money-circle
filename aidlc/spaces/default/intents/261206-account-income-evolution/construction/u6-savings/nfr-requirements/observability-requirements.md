# Requisitos de observabilidade — U6 (caixinhas)

**Entradas:**
- o desenho funcional de U6: `rules.md` (BR3.2) e `functional-spec.md` (F1 a F8);
- NFR7 de `requirements`;
- `docs/operacao/observabilidade.md`: o registrador JSON por rota, com `correlationId`, `route`, `outcome`, `durationMs` e `errorType`.

Os requisitos de observabilidade de U1 a U5 continuam valendo. U6 não cria painel, alerta nem métrica nova: usa o registrador de hoje.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR7.28 | Toda ação de U6 deixa uma linha no registrador, com rota e resultado. | As rotas são:<ul><li>`savings.create`, `savings.rename`, `savings.update_value`, `savings.archive` e `savings.restore`;</li><li>`savings.invest`, `savings.redeem` e `savings.delete_movement`;</li><li>`savings.list` e `savings.movements`.</li></ul>Cada uma tem `outcome` `ok`, `validation`, `conflict`, `not_found` ou `unexpected`, e `durationMs`. Um erro inesperado leva `errorType` (por exemplo `SavingsWriteFailed`), nunca a mensagem do banco com valores. O teste do registrador confere as rotas e os campos. | NFR7, BR3.2, NFR7.27 |
| NFR7.29 | O resumo guardado continua visível quando U6 o invalida. | A rota de leitura do saldo de U4 continua registrando `balance.summary_save_failed` quando a gravação do resumo falha, e não muda por U6. Uma recusa de resgate acima do valor fica como `outcome` `validation`, sem valor, para medir quantas vezes acontece. | NFR7, BR2.2, ADR-012 |

**SLI acompanhado:** a taxa de `outcome` `unexpected` nas rotas `savings.*` na homologação, olhada na conferência da entrega da fatia 3, como as demais rotas (`docs/operacao/observabilidade.md`). O alvo é zero `unexpected` na conferência.
