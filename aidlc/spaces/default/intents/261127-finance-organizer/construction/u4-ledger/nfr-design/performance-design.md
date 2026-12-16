# Desenho de Desempenho — U4 Registro completo (`u4-ledger`)

**Entradas:** `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U4; `functional-spec.md`; `contract-summary`.

| Requisito | Como |
|---|---|
| NFR1.12 (registrar) | Uma transação. A compra em 24 parcelas é uma inserção da compra e uma instrução de parcelas |
| NFR1.13 e NFR10.10 (garantir o mês) | Uma consulta barata primeiro: há série do organizador com `last_materialized_month` atrás do mês? Sem nenhuma, nada mais roda (até 50 ms). Com alguma, `app.ensure_series_month` grava todas as ocorrências que faltam numa única instrução, com `generate_series` de meses. Uma série parada há 5 anos (72 ocorrências) fica em até 500 ms. Uma parada há mais tempo grava mais linhas na mesma instrução, dentro do `statement_timeout` de 5 s: 10 anos são 132 linhas. Não há corte, para nenhum mês ficar sem a sua ocorrência. O pior caso medido é 30 séries paradas há 5 anos (cerca de 2.160 linhas) em até 2 s, numa só inserção em lote; depois da primeira abertura, as seguintes voltam à consulta barata |
| NFR1.14 e NFR1.4 (lista) | O índice da U1 por organizador e data continua servindo; as marcas vêm de colunas da própria linha |
| NFR1.15 (totais) | Somas agregadas por tipo no banco, com o índice por organizador e data; os 6 meses numa consulta agrupada por mês |
| NFR1.16 (apagar grande) | `app.delete_organizer_ledger` apaga por organizador com índices em todas as tabelas, em poucas instruções |
| NFR2.4 (caminho mínimo) | "Mais opções" recolhido por padrão; os testes de três ações da U1 e da U3 continuam |

**Onde garantir o mês roda:** no carregamento do início (antes da lista), do resumo e da divisão, na transação da pessoa, antes das leituras. A exportação garante o mês atual de cada organizador.
