# Requisitos de Escala — U2 Categorias (`u2-categories`)

**Entradas:** `functional-spec.md` e `rules.md` da U2, NFR5 e NFR10 de `requirements`, `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

**Volume esperado:** cerca de 100 pessoas, cada organizador com poucas dezenas de categorias. Quem cresce é a quantidade de lançamentos, que a contagem de uso percorre.

| ID | Requisito | Critério | Origem |
|---|---|---|---|
| NFR10.5 | A contagem de uso tem índice próprio e não lê lançamentos de outros membros nem de outros organizadores. | O plano da consulta usa o índice num teste de integração com 10.000 lançamentos. | NFR10, NFR1.5 |
| NFR10.6 | Não há limite de quantidade de categorias, e as telas continuam utilizáveis com muitas. | Com 100 categorias num tipo, a tela de categorias e a lista "Mais" rolam sem cortar itens. | NFR10, F1, BR7.5 |

**NFR5 (dinheiro exato):** a U2 não guarda nem calcula valores monetários.
