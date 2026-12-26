# Desenho de Observabilidade — U4 Registro completo (`u4-ledger`)

**Entradas:** `observability-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md` e `tech-stack-decisions.md` da U4; `functional-spec.md`; o `Result` em `contract-summary`.

Usa o registrador e a métrica `private.request_metric` da U1.

- **Códigos:** os de NFR13.11, aceitos pela lista do registrador.
- **Proibido:** nenhum nome de cartão, descrição, valor ou identificador em registro ou rótulo de métrica.
- **Garantir o mês:** `month.ensure` registra quantas ocorrências gravou, só como número, para acompanhar séries paradas.
- **Alertas e painel:** nada novo. Um `month.ensure` com mais de 500 ocorrências gravadas registra em nível de aviso, para aparecer na busca de avisos da U1.
