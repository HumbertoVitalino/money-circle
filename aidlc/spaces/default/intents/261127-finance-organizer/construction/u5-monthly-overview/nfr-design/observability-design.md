# Desenho de Observabilidade — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `observability-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md` e `tech-stack-decisions.md` da U5; `functional-spec.md`; o `Result` em `contract-summary`.

Usa o registrador e a métrica `private.request_metric` da U1.

- **Códigos (NFR13.12):** `overview.month` (Resumo e início), `overview.balances` (seletor) e `overview.export`. O revisor dos requisitos apontou que o padrão de rotas de `src/platform/log/logger.ts` hoje rejeita o prefixo `overview.`; a U5 acrescenta `overview` à lista de prefixos aceitos, como a U4 fez com os dela, e o teste do registrador cobre os três códigos.
- **Contagem:** a exportação registra só a quantidade de linhas, como número, pelo campo `count` que a U4 acrescentou ao registrador.
- **Proibido:** valores, nomes, descrições ou identificadores em registro ou rótulo de métrica.
- **Qualidade (NFR11.8):** o `npm run verify` continua sendo o portão, com o piso de 80% inalterado.
- **Alertas e painel:** nada novo.
