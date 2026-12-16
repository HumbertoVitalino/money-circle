# Requisitos de Confiabilidade — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `functional-spec.md` e `rules.md` da U5, NFR5 e NFR9 de `requirements`, `LedgerPortV1` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR5.3 | Percentuais e valores do CSV saem de inteiros: os percentuais somam exatamente 100 e o valor em reais é formatado a partir de centavos, sem ponto flutuante. | Testes de unidade com 1 categoria, 3 categorias de 1/3 cada, 40 categorias e um mês sem "Outras"; valores de 1 centavo e do máximo. | NFR5, BR19.4, BR19.10 |
| NFR9.22 | Uma falha ao ler o Resumo mostra "Não foi possível carregar. Tentar de novo." e não derruba a tela; "Tentar de novo" lê de novo. | Teste de componente e teste ponta a ponta com a rede cortada. | NFR9, F2 |
| NFR9.23 | Uma falha nos saldos não impede o seletor de abrir nem de trocar de organizador. | Teste de componente com a leitura dos saldos falhando. | NFR9, BR19.7 |
| NFR9.24 | Uma falha na exportação mostra "Não foi possível exportar. Tentar de novo." e não entrega arquivo pela metade. | Teste de integração com falha forçada no meio da leitura. | NFR9, F5 |

**NFR12:** a U5 não guarda dados; nada muda no backup.
