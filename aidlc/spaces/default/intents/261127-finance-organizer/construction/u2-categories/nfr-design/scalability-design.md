# Desenho de Escala — U2 Categorias (`u2-categories`)

**Entradas:** `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U2; `functional-spec.md`; `contract-summary`.

O desenho da U1 continua: servidor sem estado, conexões pelo pooler e uma transação por pedido.

## Índice da contagem (NFR10.5)

- Índice `(organizer_id, author_membership_id, kind, category_id)` na tabela de lançamentos.
- A tabela é do Ledger, e o índice entra junto com a leitura `getCategoryUsage`, que a U2 acrescenta ao Ledger.
- O teste confere com `EXPLAIN` que o índice é usado com 10.000 lançamentos, com as estatísticas atualizadas antes, como o teste de plano da U1.
- O filtro por organizador e autora é conferido por um teste com dados de dois membros: a contagem de um não muda com os lançamentos do outro.

## Volume de categorias (NFR10.6)

Sem limite e sem paginação: são poucas dezenas por organizador. A lista "Mais" e a tela de categorias rolam. Um teste de componente com 100 categorias confere que todas aparecem.
