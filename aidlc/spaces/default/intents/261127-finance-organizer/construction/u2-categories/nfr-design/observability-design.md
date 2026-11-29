# Desenho de Observabilidade — U2 Categorias (`u2-categories`)

**Entradas:** `observability-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md` e `tech-stack-decisions.md` da U2; `functional-spec.md`; o `Result` em `contract-summary`.

Usa o registrador estruturado e a métrica `private.request_metric` da U1 (NFR13.7).

| Ação | Código registrado |
|---|---|
| Criar categoria | `category.create` |
| Renomear | `category.rename` |
| Arquivar | `category.archive` |
| Restaurar | `category.restore` |
| Contar uso e ordenar | `category.order` |

- Cada registro leva ação, resultado (código do `Result`), duração e identificador de correlação.
- A queda para a ordem padrão grava um aviso `category.usage_unavailable`.
- Nenhum campo leva nome de categoria (NFR7.6).
- Não há alerta nem painel novo.
