# Resultados de Desempenho — Intenção 261206

**Entradas:**
- `performance-validation-questions.md` (Q1: A, Q2: A) e `load-test-plan.md`.
- `construction/<unidade>/nfr-requirements/performance-requirements.md` e `scalability-requirements.md` de U1 a U7.
- `construction/<unidade>/nfr-design/performance-design.md` e `scalability-design.md` de U1 a U7.
- `operation/observability-setup/dashboards.md`.
- `construction/build-and-test/test-results.md`.

## Sondagem de chamadas ao mesmo tempo (esta etapa)

**Data:** 2026-12-11. **Alvo:** `https://orcabeto-homologacao.vercel.app/api/saude`, publicado pela run 48803824985 (commit `4fcbd58`). **Forma:** 10 clientes ao mesmo tempo, por 60 s, depois de 1 chamada de aquecimento.

| Medida | Resultado | Critério | Situação |
|---|---|---|---|
| Duração | 60,1 s | 60 s | — |
| Chamadas | 10.111 | — | — |
| Vazão | 168,4 chamadas por segundo | Bem acima das menos de 10 por segundo do pico esperado | Atende |
| Respostas 200 | 10.111 (100%) | 0 erros | Atende |
| Erros (503 ou falha de rede) | 0 | 0 | Atende |
| p50 | 57 ms | — | — |
| p95 | 81 ms | ≤ 300 ms | Atende |
| p99 | 137 ms | — | — |
| Máximo | 406 ms | — | — |
| Região de cada resposta | `gru1` nas 10.111 | Toda resposta em `gru1` | Atende |

**Desvio do plano:** o plano estimava cerca de 600 chamadas, pensando em respostas de cerca de 1 s. Como as respostas levaram cerca de 60 ms, foram 10.111 chamadas. Elas passam longe das menos de 10 chamadas por segundo esperadas no pico, mas também gastaram mais da cota da homologação do que o previsto. Não houve erro nem lentidão. **Confira** o uso de funções da Vercel e o do Supabase no painel de uso (`dashboards.md`) antes do fim do mês.

## O que já tinha sido medido

| Medida | Onde | Resultado | Meta |
|---|---|---|---|
| LCP do painel, mediana de 3 | CI (Lighthouse, run 48744380672) | 868 ms | ≤ 3.000 ms (NFR1.40, NFR1.70) |
| LCP da fatura, dono e convidada | CI | 803 ms e 779 ms | ≤ 3.000 ms (NFR1.52) |
| LCP do painel, mediana de 3 (2.490, 2.397 e 2.406 ms) | Homologação, conferência da run 48803824985 | 2.406 ms | ≤ 3.000 ms |
| LCP da fatura, mediana de 3 | Homologação, mesma run | 919 ms | ≤ 3.000 ms |
| Ponta a ponta da conta de teste | Homologação, mesma run | 1 teste passou, em 12,6 s | Passar |
| `/api/saude`, 5 chamadas em sequência | Homologação, em 2026-12-11 | A primeira levou 1,34 s, na partida a frio; as outras, de 70 a 116 ms | 200 |
| Cada meta de tempo no servidor, de U1 a U7 | `tests/integration/u*/performance.test.ts`, CI do PR #14 | Todas passaram | Ver `nfr-validation-matrix.md` |

## Análise dos gargalos

1. **A tela do painel em homologação é a meta mais apertada.** O LCP do painel foi de 868 ms no CI, mas de 2.406 ms em homologação, com 594 ms de folga até a meta de 3 s.
   - **O que pesa:**
     - **Rede:** o CI mede o servidor na mesma máquina; em homologação, as chamadas atravessam a rede até `gru1` e `sa-east-1`.
     - **Partida a frio:** a primeira chamada levou 1,34 s.
     - **Blocos do painel:** o painel carrega vários blocos, cada um no seu `Suspense`: os de U4, cartões (NFR1.53), investimentos (NFR1.62) e VR/VA (NFR1.70).
   - **Como acompanhar:** a conferência de cada entrega mede o LCP do painel e falha acima de 3 s. É ela que avisa se uma mudança comer a folga.
2. **A conexão com o banco não limitou nada.** Cada função abre no máximo 1 conexão (`max: 1`), e o pooler do Supabase em modo de transação dividiu bem as 10 conexões ao mesmo tempo: sem nenhum erro, e com p99 de 137 ms.
3. **A partida a frio é o pior caso de uma pessoa sozinha.** Com pouco uso, a primeira chamada depois de um tempo parado pode levar mais de 1 s. Isso cabe nas metas de tela, mas é o que a pessoa sente quando abre o app à noite.

## Capacidade

| Item | Valor |
|---|---|
| Vazão medida, sem erro | 168 chamadas por segundo, com 10 conexões ao mesmo tempo |
| Pico esperado (Q1: A) | Menos de 10 chamadas por segundo |
| Folga | Mais de 15 vezes na vazão do caminho até o banco |
| O que vai acabar primeiro | As cotas mensais do plano gratuito (funções da Vercel, banda e emails do Brevo), não a vazão. Elas estão nos painéis de uso de `dashboards.md` e nas tendências da etapa de Feedback |
| Quando medir de novo | Quando a produção passar de 50 pessoas ativas: uma carga com sessão no painel (Q2, opção B) |
