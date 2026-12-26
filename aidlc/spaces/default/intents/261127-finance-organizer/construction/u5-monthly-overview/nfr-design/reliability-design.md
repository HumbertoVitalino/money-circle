# Desenho de Confiabilidade — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U5; `functional-spec.md`; o `Result` em `contract-summary`.

| Requisito | Tratamento |
|---|---|
| NFR5.3 (inteiros) | Percentual de cada categoria = `floor(totalCents × 100 / expenseCents)` em inteiros; a sobra `100 − soma` vai para "Outras" ou para a maior (BR19.4). O valor em reais é formatado de centavos: parte inteira `cents / 100`, centavos `cents % 100` com dois dígitos, sinal "-" nas saídas. Nenhum `Number` com fração |
| NFR9.22 (Resumo) | A tela usa o estado de erro da UiKit ("Não foi possível carregar. Tentar de novo."), que refaz a leitura; um erro esperado (`NOT_FOUND`) mostra "não encontrado" |
| NFR9.23 (seletor) | O slot de saldo é opcional: uma falha registra o erro e o seletor mostra os organizadores sem saldo |
| NFR9.24 (exportação) | O corpo é montado inteiro em memória e só é enviado no fim. Uma falha em qualquer janela vira um erro antes de qualquer byte do arquivo: o Perfil recebe a resposta de erro e mostra "Não foi possível exportar. Tentar de novo." |

**Ordem das linhas do CSV (pendência do Desenho Funcional):** as linhas seguem a data (`occurredOn`), depois o nome do organizador na ordem do português, depois a ordem em que o Ledger as devolve dentro do organizador, que é a de registro (`listTransactionsForExport` lê pelo índice por organizador, data e hora do registro). A U5 não precisa de um instante de registro em `TransactionViewV1`.

**NFR12:** a U5 não guarda dados.
