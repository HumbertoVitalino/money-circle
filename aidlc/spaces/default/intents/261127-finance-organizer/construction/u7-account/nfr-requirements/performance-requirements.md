# Requisitos de Desempenho — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `functional-spec.md` (F1–F8) e `rules.md` (BR21.1–BR21.25) da U7, NFR1 e NFR2 de `requirements`, o evento `AccountDeleted` em `contract-summary` e a stack da U1 (`technology-stack`).

As metas da U1 à U6 continuam valendo.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.24 | A conferência do aceite atual (BR21.4) e a do último uso (BR21.12) não deixam as páginas mais lentas. | Nenhuma consulta a mais ao banco numa página de quem já aceitou, contada em teste de integração; em homologação, o tempo no servidor da página Início não sobe mais que 20 ms no p95 de 50 pedidos, medido antes e depois da U7 pelo roteiro de medição da operação. | NFR1, BR21.4, BR21.12 |
| NFR1.25 | "Antes de começar", T2, "Criar nova senha" e "Privacidade e dados" ficam utilizáveis em 3 segundos no 4G. | Em homologação, até 300 ms no servidor no p95 de 50 pedidos, sem contar o Google e o email; nos testes de integração, cada uma responde em menos de 1 s. | NFR1, F3, F4, F7 |
| NFR1.26 | A exclusão da conta termina dentro dos limites de execução. | Com 10.000 lançamentos no espaço pessoal, 5 organizadores compartilhados e 24 meses fechados: a transação da exclusão leva menos de 3 s no teste de integração, abaixo do limite de 5 s por comando do papel do servidor no banco; a função da Vercel que a roda tem duração máxima configurada de 30 s. | NFR1, BR21.17 |
| NFR2.6 | O caminho mínimo do registro continua igual para quem já aceitou. | Nenhum passo novo depois da entrada; os testes ponta a ponta da U1 e da U4 continuam passando. | NFR2, BR21.4 |
