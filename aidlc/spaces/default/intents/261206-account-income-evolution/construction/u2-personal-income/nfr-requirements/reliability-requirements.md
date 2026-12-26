# Requisitos de confiabilidade — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- `functional-spec.md` e `rules.md` de U2;
- NFR3 e NFR10 de `requirements`;
- o evento `AccountDeleted` e os contratos 1, 11 e 15 de `contract-summary`;
- a stack atual (`technology-stack`);
- a resposta Q2 de `nfr-requirements-questions.md`;
- `team.md` (`## Deployment`): toda migração funciona com o código da publicação anterior.

Os requisitos de confiabilidade de U1 (NFR3.2 a NFR3.6 e NFR10.1 a NFR10.3) continuam valendo.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.8 | Salvar R4 é tudo ou nada. | Teste de integração com três linhas, a segunda inválida: nenhuma é gravada, e a resposta aponta a segunda linha. | NFR3, BR1.8 |
| NFR3.9 | Um salvar de R4 ao mesmo tempo que um congelamento dá um resultado coerente: o congelamento vê todas as linhas do salvar ou nenhuma. | Teste de integração com os dois pedidos em paralelo, conferindo que as cotas guardadas batem com um dos dois estados (extensão de NFR3.5). | NFR3, BR1.7, BR1.8, BR3.4 |
| NFR3.10 | Lançar a mesma avulsa duas vezes, com a mesma chave, grava uma só, também em paralelo. | Teste de integração com dois envios em sequência e dois em paralelo: uma linha, e as duas respostas devolvem a mesma entrada. | NFR3, BR2.4 |
| NFR3.11 | A exclusão de conta continua tudo ou nada com as tabelas novas. | O teste de NFR3.4, com ajustes e avulsas: com falha forçada, nada muda; sem falha, nada da pessoa sobra. | NFR3, BR4.4, AC7.2.3 |
| NFR3.12 | Encerrar uma fonte apaga, na mesma transação, os ajustes depois do novo fim. Uma falha desfaz os dois. | Teste de integração: depois do encerramento, nenhum ajuste fica depois do fim; com falha forçada, a fonte e os ajustes continuam como estavam. | NFR3, BR1.10 |
| NFR3.13 | Uma falha ao salvar R4 ou R5 mantém o que foi digitado e oferece [Tentar de novo]. Tentar de novo uma avulsa usa a mesma chave. | Teste ponta a ponta com a rede cortada em R4 e em R5. Teste de componente: a chave não muda entre as tentativas do mesmo formulário. | NFR3, F2, F4, BR2.4 |
| NFR10.4 | A migração de U2 não apaga dados e não muda nenhuma função que o código TypeScript chama. Ela funciona com o código da publicação anterior (U1). Numa transação só, ela faz o seguinte. **1.** Cria as duas tabelas. **2.** Solta e recria `app.person_month_incomes` com a coluna nova `has_source`. O `create or replace` não muda o tipo de retorno, e só funções SQL a chamam, nunca o código TypeScript. **3.** Reaplica, logo depois, os mesmos `revoke` de U1 (nenhum papel a executa). **4.** Troca os corpos de `app.month_split`, `app.freeze_split_on_exit` e `app.delete_my_income_on_account_deletion` com `create or replace`, sem mudar as assinaturas nem os privilégios. **5.** Cria `app.my_month_split_targets`. | Teste de integração: a migração aplicada sobre um banco com os dados de U1 mantém fontes, valores, meses congelados e cotas. Os testes de integração de U1 continuam passando no banco com a migração de U2. O teste de catálogo de NFR2.10 roda depois de todas as migrações e confere que `person_month_incomes` continua sem `execute` para `anon`, `authenticated` e `public`. Um teste de catálogo confere que as assinaturas de `month_split`, `freeze_split_on_exit` e `delete_my_income_on_account_deletion` são as de U1. | NFR10, team.md (Deployment) |
| NFR10.5 | Não há backup da homologação antes do merge de U2 (Q2), porque a migração não apaga dados. Voltar atrás em U2 é voltar o código pela Vercel; as tabelas novas ficam e não atrapalham o código de U1. Uma correção vai por uma migração nova. | `docs/operacao/volta-atras.md` ganha uma nota sobre a migração de U2. O PR da fatia 1 não pede o backup para U2. | NFR10, Q2 |
