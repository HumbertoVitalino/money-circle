# Requisitos de Escala — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:** NFR5 e NFR10 de `inception/requirements-analysis/requirements.md`, as entidades e a lista do mês de `construction/u1-walking-skeleton/functional-design/functional-spec.md` e `rules.md` (BR4.1, BR4.8), a publicação única de `inception/contract-design/contract-summary.md` e as respostas Q1, Q2 e Q4 de `nfr-requirements-questions.md`.

## Projeção de carga

| Grandeza | No lançamento | Teto de projeto da U1 |
|---|---|---|
| Pessoas com conta | cerca de 100 | 1.000 |
| Lançamentos por pessoa por mês | cerca de 60 | 300 |
| Lançamentos no banco em 1 ano | cerca de 72.000 | 3,6 milhões |
| Registros simultâneos no pico | menos de 5 | 50 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR10.1 | O servidor não guarda estado entre pedidos; tudo fica no banco. Assim a Vercel pode abrir quantas execuções precisar. | Revisão: nenhum estado de pedido em memória do processo além do pedido atual. | NFR10 |
| NFR10.2 | As conexões ao Postgres passam pelo pooler em modo de transação, porque funções sem servidor abrem muitas conexões curtas. Cada execução usa no máximo uma conexão por vez. | Configuração do driver conferida no NFR Design; teste de carga leve com 50 registros simultâneos em homologação sem erro de conexão. | NFR10, Q2 |
| NFR10.3 | As tabelas têm índices para as consultas da U1: lançamentos por organizador e data, participação por pessoa, categorias por organizador. | Plano da consulta da lista usa o índice, conferido num teste de integração com 10.000 lançamentos. | NFR10, NFR1.4 |
| NFR10.4 | Crescer além do plano gratuito é trocar de plano na Vercel e no Supabase, sem mudar código. | Nenhuma escolha da U1 depende de recurso exclusivo do plano gratuito. | NFR10 |
| NFR5.1 | Valores monetários são inteiros de centavos no banco e no código, com capacidade para R$ 9.999.999,99 em cada lançamento e para a soma de um mês inteiro sem estourar. | Teste de unidade do `Money` nos limites (1 centavo, R$ 9.999.999,99) e da soma de 300 lançamentos no valor máximo. | NFR5, BR4.1 |
