# Relatório de SLOs — Intenção 261206

**Entradas:**
- `feedback-optimization-questions.md` (Q1 a Q4: A).
- `operation/observability-setup/slo-config.md`, `alarms.md` e `dashboards.md`.
- `operation/deployment-execution/deployment-log.md`.
- `operation/performance-validation/test-results.md`.
- `operation/incident-response/incident-plan.md`.
- As execuções do GitHub Actions desde 2026-12-06 e uma chamada a `/api/saude` em homologação, as duas em 2026-12-11.

**Data:** 2026-12-11.

## Situação geral

**Ainda não há medição de produção.** A produção não existe (`deployment-log.md`, "Produção"), e o fluxo diário de indicadores (`indicators.yml`) só roda em `main`, que ainda não tem nenhum fluxo. Por isso:
- os SLOs de `slo-config.md` ficam **sem dado**, e não violados;
- o orçamento de erro **ainda não começou a contar**;
- a primeira janela de 30 dias começa no merge do PR #15.

Até lá, este relatório usa a homologação como linha de base. Ela não é medida de SLO, porque lá só há a conta de teste e quem testa, mas mostra se o caminho de publicação e as telas se comportam.

## SLOs do produto

| SLI | SLO (30 dias corridos) | Produção | Linha de base em homologação | Situação |
|---|---|---|---|---|
| Pedidos sem erro inesperado | 99% | Sem dado | A sondagem fez 10.111 chamadas sem nenhum erro (`test-results.md`) | Sem dado; a linha de base atende |
| Registros com resposta em até 700 ms | 95% | Sem dado | O caminho até o banco teve p95 de 81 ms e p99 de 137 ms; o teste de integração de U3 passou com 300 ms (`slo-config.md`) | Sem dado; a linha de base atende |
| Disponibilidade de `/api/saude` | 99,5% | Sem dado: o monitor externo será criado depois do domínio (`alarms.md`) | `200` em todas as 9 conferências de entrega e na chamada de hoje (1,38 s, com partida a frio) | Sem dado |
| Conferências pós-publicação aprovadas | 100% por publicação | Nenhuma publicação | **9 de 9** entregas com `conferir` verde, sem nenhuma volta atrás (`deployment-log.md`) | A linha de base atende |

## Metas por tela (`slo-config.md`)

Todas as metas por tela de U1 a U7 passaram no CI do PR #14, e as metas de painel e fatura passaram também em homologação (`test-results.md`).

| Meta | CI | Homologação | Folga em homologação |
|---|---|---|---|
| Painel, LCP até 3.000 ms | 868 ms | 2.406 ms | **594 ms**, a menor folga |
| Fatura, LCP até 3.000 ms | 803 ms | 919 ms | 2.081 ms |
| Ações em até 300 ms (U1, U2, U3, U6, U7) | Passaram | Caminho até o banco com p95 de 81 ms | — |

## Orçamento de erro

| Item | Valor |
|---|---|
| Orçamento de 30 dias | 1% dos pedidos com erro inesperado; cerca de 3 h 36 min fora do ar |
| Gasto até hoje | Não se aplica: a produção não existe |
| Política (`slo-config.md`) | Quando os erros de 30 dias passarem de 1%, a próxima entrega é de correção, e você decide |
| Alerta antes de romper | Mais de 0,5% num dia, e p95 do registro acima de 600 ms num dia (`alarms.md`) |

## Saúde do caminho de entrega

Isto não é um SLO do produto, mas mostra quanto custa levar uma mudança até homologação. Fonte: GitHub Actions, de 2026-12-06 a 2026-12-11.

| Medida | Valor |
|---|---|
| Entregas em homologação | 9 de 9 verdes, com a última em 11 min (`deployment-log.md`) |
| CI dos pull requests | 13 verdes e 11 vermelhas em 24 execuções concluídas, mais 8 canceladas |
| Vermelhas por alarme falso do gitleaks | 4: as chaves de idempotência fixas nos testes, uma vez por fatia |
| Vermelhas pelo ambiente do CI | 1: o Supabase local não subiu, por limite do registro e porta ocupada (run 48833008998) |
| Vermelhas por defeito real ou teste a atualizar | 6, todas corrigidas antes do merge |

Cerca de **metade das vermelhas** (5 de 11) não vinha do código do produto. As propostas estão em `feedback-loop.md`.

## O que medir quando a produção existir

1. **No dia do merge do PR #15:** rodar à mão o `indicators.yml` e o `auth-config.yml` em `main`. É a primeira vez que eles rodam, e `liberacao.md` já pede isso.
2. **Depois do domínio:** criar o monitor externo, para o SLO de disponibilidade passar a ter dado.
3. **30 dias depois da promoção:** fazer o primeiro relatório de SLO de verdade, com os 4 SLIs acima e a folga do painel medida em produção.
4. **Quando a produção passar de 50 pessoas ativas:** rever os SLOs, o RPO e o RTO, e medir de novo com carga e sessão (`incident-plan.md`; Validação de Desempenho, Q2, opção B).
