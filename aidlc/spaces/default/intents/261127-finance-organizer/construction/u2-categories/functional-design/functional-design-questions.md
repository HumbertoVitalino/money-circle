# Perguntas do Desenho Funcional — U2 Categorias (`u2-categories`)

**Entradas:** a U2 em `unit-of-work.md`, as histórias US2.7 e US2.8, os requisitos FR3.1–FR3.4, a porta `CategoriesPortV1` do contrato, a tela T10 dos mockups e o que a U1 já construiu em `src/categories/`.

## Q1. [Produto] Nome igual ao de uma categoria arquivada

Se "Pet" está arquivada e alguém tenta criar "pet", o que acontece? Os requisitos só dizem que nomes repetidos são recusados.

A. Recusar com "Essa categoria já existe" e avisar que ela está arquivada, para restaurar
B. Restaurar a categoria arquivada automaticamente
C. Criar uma categoria nova com o mesmo nome
X. Other (please specify)

[Answer]: A

## Q2. [Produto] O que pode mudar nas categorias padrão

Os membros podem criar, renomear e arquivar categorias (FR3.2). O resumo do mês joga a diferença de arredondamento em "Outras" (FR7.2), então mexer nela tem efeito no resumo.

A. Todas podem ser renomeadas e arquivadas, menos "Outras" (de despesa e de receita), que fica fixa
B. Todas podem ser renomeadas e arquivadas, inclusive "Outras", desde que reste uma ativa por tipo
C. As categorias padrão só podem ser arquivadas, nunca renomeadas
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Período das "5 mais usadas"

O registro rápido mostra primeiro as 5 categorias que a pessoa mais usa naquele organizador (FR3.4). Falta dizer quais lançamentos contam.

A. Todo o histórico da pessoa no organizador
B. Só os últimos 90 dias
C. Só os últimos 30 dias
X. Other (please specify)

[Answer]: A
