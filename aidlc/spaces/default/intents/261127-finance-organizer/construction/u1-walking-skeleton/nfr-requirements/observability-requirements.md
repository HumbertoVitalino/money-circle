# Requisitos de Observabilidade — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos de origem: NFR7, NFR9, NFR11 e NFR13 de `inception/requirements-analysis/requirements.md`.
- Desenho funcional: a regra BR5.2 de `construction/u1-walking-skeleton/functional-design/rules.md` e os fluxos de `functional-spec.md`.
- Contrato de erros: `Result` e `DomainError` em `inception/contract-design/contract-summary.md`.
- Respostas: Q6 de `nfr-requirements-questions.md`, que deixa só os registros da Vercel, sem serviço externo.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.3 | Cada pedido ao servidor gera uma linha de registro estruturada com hora, rota, resultado (sucesso, código do `DomainError` ou falha inesperada), duração e identificador de correlação, sem nenhum dado pessoal ou valor. | Teste de unidade do registrador e conferência das linhas em homologação. | NFR13, BR5.2 |
| NFR13.4 | Indicador de saúde: o endereço de saúde (NFR9.6) é a métrica de saúde da aplicação. | Responde em homologação depois de cada publicação. | Guarda da Operação |
| NFR13.5 | Indicador de erros: a taxa de falhas inesperadas é contada pelas linhas com resultado "falha inesperada" nos registros da Vercel, por dia. | O passo a passo de consulta está no README de operação; a consulta é testada em homologação. | Guarda da Operação, NFR13 |
| NFR13.6 | O tempo do registro (NFR1.3) é medido pela duração nas linhas de registro do caso de uso "registrar lançamento". | Consulta do percentil 95 documentada e executada no B1. | NFR1, NFR13 |
| NFR11.3 | O `npm run verify` imprime o resultado de cada etapa (tipos, lint, formatação, unidade, integração, ponta a ponta, cobertura) e sai com erro quando qualquer uma falha. | Executar com uma etapa quebrada e conferir a saída e o código de saída. | NFR11 |

## Alertas

No MVP não há alerta automático: os planos gratuitos e a escolha de Q6 não incluem um serviço de alertas. A consulta diária da taxa de falhas (NFR13.5) é feita por você.

As metas de serviço com janela, como "99% de sucesso em 30 dias", entram na etapa de Observabilidade da Operação.
