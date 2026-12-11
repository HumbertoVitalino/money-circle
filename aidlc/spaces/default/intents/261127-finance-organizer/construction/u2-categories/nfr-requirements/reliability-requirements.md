# Requisitos de Confiabilidade — U2 Categorias (`u2-categories`)

**Entradas:** `functional-spec.md` e `rules.md` da U2, NFR9 e NFR12 de `requirements`, os eventos na mesma transação em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

Os requisitos da U1 (NFR9.1–NFR9.6) continuam valendo.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.7 | Uma falha ao criar ou renomear mantém o que foi digitado e mostra mensagem clara com como tentar de novo. | Teste ponta a ponta que corta a rede no envio e encontra o nome no campo. | NFR9, F2, F3 |
| NFR9.8 | A falha ou a demora da contagem de uso não bloqueia o registro: passado 1 s, ou com erro, vale a ordem padrão. | Teste de unidade com a leitura falhando e com ela demorando: o registro recebe a ordem padrão. | NFR9, BR7.4 |
| NFR9.9 | Pedidos simultâneos e dados repetidos têm resultado definido:<br>• duas criações do mesmo nome gravam uma só, e a outra recebe "Essa categoria já existe";<br>• categorias com a mesma posição de ordem saem sempre na mesma sequência, desempatadas pelo nome e depois pelo identificador;<br>• contagens de uso de categorias arquivadas, de outro tipo ou de outro organizador são ignoradas. | Um teste de integração para a criação simultânea e testes de unidade para o desempate e para as contagens ignoradas. | NFR9, BR6.2, BR7.1 |
| NFR9.10 | A limpeza por `OrganizerDeleted` apaga tudo ou nada e pode ser repetida. | Teste de integração que força uma falha depois da limpeza e encontra as categorias intactas; publicar duas vezes não dá erro. | NFR9, BR8.3 |

**NFR12 (backup):** a tabela de categorias já entra no backup definido em NFR12.1.
