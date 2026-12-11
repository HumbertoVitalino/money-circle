# Requisitos de Observabilidade — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `functional-spec.md` e `rules.md` da U3, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.9 | As ações novas gravam o registro estruturado e a métrica de duração e resultado da U1, com códigos próprios: criar, trocar e apagar organizador; convidar, reenviar, cancelar, abrir e aceitar convite; sair e remover. | Teste de unidade do registrador e conferência das métricas. | NFR13 |
| NFR13.10 | Falhas do provedor de email são registradas com o tipo do erro do provedor, sem o email. Há uma contagem diária de emails de convite enviados, sem dado pessoal, para acompanhar a cota. | Teste de unidade do adaptador; consulta da contagem na métrica. | NFR13, BR10.9 |

Não há alerta novo. A contagem de convites entra no acompanhamento manual da U1.
