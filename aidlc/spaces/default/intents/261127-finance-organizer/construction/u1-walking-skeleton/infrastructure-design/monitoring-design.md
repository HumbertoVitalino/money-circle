# Desenho de Monitoramento — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- A estratégia de observabilidade de `construction/u1-walking-skeleton/nfr-design/observability-design.md`, com as métricas em `private.request_metric` e o registro estruturado.
- A saúde de `reliability-design.md`, as metas de `performance-design.md` e os componentes de `logical-components.md`.
- Os componentes em `inception/domain-design/components.md`.
- Os fluxos em `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- As respostas de `infrastructure-design-questions.md`.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Saúde da aplicação | `/api/saude`, chamado pela etapa 7 de `deliver.yml` depois de cada publicação | Tem de responder 200 | Mostra que a aplicação alcança o banco (NFR9.6) |
| Taxa de erros inesperados por dia | `private.request_metric`, linhas com `outcome = 'unexpected'` sobre o total | Acima de 1% num dia pede investigação | Primeiro sinal de defeito em produção (NFR13.5) |
| Tempo do registro no servidor (p95 por dia) | `private.request_metric`, `route = 'action:recordTransaction'` | Acima de 700 ms pede investigação | Meta de NFR1.3 |
| Recusas do limitador por dia | `private.request_metric`, `outcome = 'RATE_LIMITED'` nas rotas de autenticação | Mais de 50 num dia pede investigação | Sinal de ataque de senha ou de limite apertado demais (NFR3.7) |
| Maior conteúdo visível do início | Lighthouse na etapa 7 de `deliver.yml`, a cada publicação em homologação; o resultado entra na verificação `entrega-homologacao`, que a proteção de `main` exige | Acima de 3,0 s na mediana de 3 execuções bloqueia a promoção para `main` | Meta de NFR1.1 |
| Uso do plano gratuito (banco, conexões, execuções) | Painéis da Vercel e do Supabase | Acima de 70% de qualquer limite | Hora de trocar de plano (NFR10.4) |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência pós-publicação falhou | A etapa 7 de `deliver.yml` terminou com erro | P1 | Email do GitHub Actions para você |
| Migração ou publicação falhou | A etapa 5 ou 6 de `deliver.yml` terminou com erro (inclusive projeto pausado) | P1 | Email do GitHub Actions para você |
| CI vermelho em `develop` ou `main` | Qualquer job em vermelho depois do merge | P2 | Email do GitHub Actions para você |

**Sem alerta automático para os outros indicadores:** não há serviço de alertas nos planos escolhidos (Q6 de NFR Requirements). A taxa de erros, o tempo e as recusas são conferidos por você uma vez por dia, com a consulta de `docs/operacao/observabilidade.md`.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Pedidos sem erro inesperado sobre o total | 99% | 30 dias corridos, a partir de `private.request_metric` |
| Registros de gasto com resposta do servidor em até 700 ms | 95% | 30 dias corridos |
| Conferências pós-publicação aprovadas | 100% das publicações em produção | Por publicação |

**O que é um SLO aqui:** é uma meta interna para decidir onde investir, não um compromisso com quem usa o produto. NFR9 é melhor esforço dos planos gratuitos.

## Logs & Tracing

- **Registros da aplicação:** uma linha JSON por pedido, com a lista fechada de campos de `observability-design.md`, nos registros da Vercel. Eles servem para investigar um erro na hora e ficam pouco tempo no plano gratuito.
- **Métricas guardadas:** ficam em `private.request_metric` por 90 dias, sem dados pessoais.
- **Seguir um pedido:** o identificador de correlação, devolvido no cabeçalho da resposta e mostrado na tela de erro, liga o relato de quem usa à linha do registro. Não há rastreio distribuído.
- **Painel:** não há painel próprio. A consulta de `docs/operacao/observabilidade.md` devolve, por dia, o total de pedidos, a taxa de erros, o p95 do registro e as recusas do limitador.
