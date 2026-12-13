# Matriz de Validação dos NFRs — Intenção 261206

**Entradas:**
- `performance-validation-questions.md` (Q1: A, Q2: A), `load-test-plan.md` e `test-results.md`.
- `construction/<unidade>/nfr-requirements/performance-requirements.md` e `scalability-requirements.md` de U1 a U7.
- `construction/<unidade>/nfr-design/performance-design.md` e `scalability-design.md` de U1 a U7.
- `operation/observability-setup/dashboards.md`.
- `construction/build-and-test/build-and-test-summary.md`, seção "Target Verification Matrix".

A matriz de Build and Test já traz, meta por meta, as metas de desempenho e de escala no servidor de U1 a U7, com o teste e a run de cada uma. São 54 metas: 53 `Met` e 1 `N/A`, que é a TC-CI, de outra etapa. Esta matriz não repete essas linhas. Ela mostra **meta × medida** onde a medida é desta fase de Operação: em homologação, pela rede de verdade, e com várias chamadas ao mesmo tempo.

## Metas de tela (medidas em homologação)

| Meta | Alvo | Medido no CI | Medido em homologação | Folga em homologação | Situação |
|---|---|---|---|---|---|
| NFR1.40 e NFR1.70: painel abre em até 3 s com 4G, com o bloco VR/VA | LCP ≤ 3.000 ms, mediana de 3 | 868 ms | 2.406 ms | 594 ms | Atende |
| NFR1.53 e NFR1.62: os blocos "Cartões" e "Investimentos" não atrasam o painel | Painel continua ≤ 3.000 ms | 868 ms (com os blocos) | 2.406 ms (com os blocos) | 594 ms | Atende |
| NFR1.52: fatura abre em até 3 s com 4G | LCP ≤ 3.000 ms, mediana de 3 | 803 ms (dono), 779 ms (convidada) | 919 ms | 2.081 ms | Atende |
| NFR1.61: Investimentos (R13) utilizável em até 3 s com 4G | ≤ 3 s | Passou na ponta a ponta do CI | Não medido em homologação | — | Atende no CI |
| NFR1.69: VR/VA (R14) utilizável em até 3 s com 4G | ≤ 3 s | Passou na ponta a ponta do CI | Não medido em homologação | — | Atende no CI |
| NFR1.1 e NFR1.5: Divisão em até 3 s e registro rápido sem passos novos | ≤ 3 s; mesmo caminho | Passou na ponta a ponta do CI | A ponta a ponta da conta de teste passou (12,6 s para o roteiro inteiro); a Divisão não é medida sozinha | — | Atende no CI |

## Metas no servidor (medidas com várias chamadas ao mesmo tempo)

| Meta | Alvo | Medido (sondagem de 10 clientes, 60 s) | Situação |
|---|---|---|---|
| Ações p95 ≤ 300 ms (NFR1.3, NFR1.11, NFR1.20, NFR1.21, NFR1.50, NFR1.59, NFR1.67, NFR1.68). A sondagem mede só o caminho até o banco, sem a regra de cada ação | p95 ≤ 300 ms | p95 de 81 ms; p99 de 137 ms | O caminho atende; a regra de cada ação atende no teste de integração |
| Sem erro com o pico esperado (Q1: A, 5 pessoas) | 0 erros com 2 vezes o pico | 0 erros em 10.111 chamadas | Atende |
| Dados e funções no Brasil (regra do projeto) | Toda resposta em `gru1` | 10.111 de 10.111 em `gru1` | Atende |
| NFR1.30 e NFR1.45: sem custo de infraestrutura novo | Nenhum serviço novo | Nenhum serviço novo; a sondagem usou só a homologação que já existe | Atende |

## Escala automática

Não se aplica como validação. A Vercel abre as funções sob demanda, sem nada a configurar no plano Hobby, e o banco é um só projeto do Supabase, sem réplicas. O limite que importa é a cota mensal do plano gratuito, acompanhada pelos painéis de uso (`dashboards.md`).

## Recomendações de capacidade

1. **Nada a mudar antes da produção.** Mesmo com 10 clientes chamando sem pausa, o caminho até o banco aguentou 168 chamadas por segundo sem erro. Isso é mais de 15 vezes o pico esperado.
2. **A folga do painel é a que mais pede atenção.** Com 594 ms de folga em homologação, um bloco novo no painel precisa entrar no seu `Suspense`, e a conferência da entrega mede o painel a cada publicação. Fica para a etapa de Feedback, como tendência a acompanhar.
3. **Medir de novo quando a produção passar de 50 pessoas ativas:** uma carga com sessão no painel e na fatura (Q2, opção B), com a conta de teste e por 5 minutos.
4. **Conferir a cota da homologação neste mês.** A sondagem fez 10.111 chamadas, mais do que as cerca de 600 do plano.
