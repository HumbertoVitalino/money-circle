# Requisitos de Escala — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `functional-spec.md` e `rules.md` da U7, NFR10 de `requirements`, `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR10.16 | A conferência do aceite (BR21.4) e a do último uso (BR21.12) não crescem com o número de pessoas: não consultam o banco a cada pedido de quem já aceitou. O aceite vem guardado com a sessão; o último uso fica no cookie do aparelho (NFR14.8). | Teste de integração conta as consultas ao banco numa página de quem aceitou: nenhuma a mais que antes da U7. | NFR10, BR21.4, BR21.12 |
| NFR10.17 | A limpeza de cadastros sem ativação roda em lotes. | No máximo 500 pessoas por execução; com 100 usuários previstos (NFR10), uma execução diária basta. | NFR10, BR21.24 |
| NFR10.18 | A tabela de aceites cresce só com uma linha por pessoa e versão. | Índice por pessoa; com 100 pessoas e uma versão por ano, menos de 1.000 linhas em 5 anos. | NFR10, BR21.3 |
