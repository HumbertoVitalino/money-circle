# Decisões de Stack — U4 Registro completo (`u4-ledger`)

**Entradas:** `functional-spec.md` e `rules.md` da U4, NFR8 e NFR11 de `requirements`, `contract-summary` e `technology-stack`. A stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Datas e meses | Funções puras do SharedKernel (dia efetivo, mês da parcela, intervalo de meses) sobre `MonthRef` e datas civis de São Paulo, já usadas pela U1 | Testáveis sem banco; o fuso fica num lugar só | Biblioteca de datas nova |
| Divisão das parcelas | Função pura do SharedKernel em inteiros de centavos | NFR5; já prevista para a U4 | Cálculo no banco |
| Telas | Componentes shadcn/ui e tokens do Orçabeto, com o QuickAdd da U1 ampliado | Consistência | — |
| Testes | Vitest e Playwright com axe | Já fazem parte do `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.4 | O registro completo, a edição (T6), cartões (T9) e recorrentes (T11) atendem WCAG 2.1 AA, com uso completo por teclado, contador de caracteres anunciado e a prévia das parcelas lida pelo leitor de tela. | O axe no Playwright não acha violação AA; um teste registra um parcelado e edita um recorrente só com o teclado. | NFR8 |
| NFR11.7 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 à U3 verdes. | Saída do comando. | NFR11 |
