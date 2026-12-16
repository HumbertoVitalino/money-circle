# Perguntas — Performance Validation (intenção 261206)

**Entradas:**
- `construction/<unidade>/nfr-requirements/performance-requirements.md` e `scalability-requirements.md` de U1 a U7.
- `construction/<unidade>/nfr-design/performance-design.md` e `scalability-design.md` de U1 a U7.
- `operation/observability-setup/dashboards.md`.
- `construction/build-and-test/test-results.md`.

**O que já foi medido e não volta a ser perguntado:**
- **Tempo no servidor:** cada meta de tempo no servidor (NFR1.1 a NFR1.70) tem um teste de desempenho de integração (`tests/integration/u*/performance.test.ts`). Esses testes rodam contra o Supabase local, com o volume de referência e os 1.000 organizadores de fundo, e todos passaram no CI do PR #14.
- **Telas no CI:** o Lighthouse do CI mediu o LCP do painel em 868 ms e o da fatura em 803 ms. O limite é de 3.000 ms.
- **Telas em homologação:** a conferência da última entrega (run 48803824985) mediu o LCP do painel em 2.406 ms e o da fatura em 919 ms, as duas na mediana de 3 medidas. Com isso, o painel fica 594 ms abaixo do limite, a menor folga entre as metas.
- **Saúde:** `/api/saude` em homologação respondeu 5 de 5 vezes, entre 70 e 116 ms; a primeira levou 1,34 s, por ser a partida a frio.

**O que a leitura mostrou:**
- **O que não foi medido:** os testes medem uma pessoa por vez. Ninguém mediu várias pessoas ao mesmo tempo.
- **O ponto que limita várias pessoas ao mesmo tempo:**
  - cada função da Vercel abre no máximo 1 conexão com o banco (`src/platform/db/client.ts`, `max: 1`);
  - por isso, o limite está no pooler do Supabase do plano gratuito, que aceita algumas centenas de conexões de clientes;
  - e no número de funções que a Vercel abre em paralelo.
- **Limite de cota:** um teste de carga pesado em homologação gastaria a cota do plano gratuito, que é compartilhada pelo mês.

---

## Q1. [Desempenho] Que uso esperar na produção, no começo

A. **Até 50 pessoas ativas, com no máximo 5 usando ao mesmo tempo no horário de pico** (à noite, ao lançar os gastos do dia). Essa é a mesma marca que a resposta a incidentes usou para rever as metas (recomendado: é um produto em validação, e você convida as pessoas)
B. Até 200 pessoas ativas, com no máximo 20 ao mesmo tempo
C. Até 1.000 pessoas ativas, com no máximo 100 ao mesmo tempo
X. Other (please specify)

[Answer]: A

## Q2. [Desempenho] Como validar várias pessoas ao mesmo tempo

A. **Uma sondagem leve em homologação:** 10 chamadas ao mesmo tempo a `/api/saude`, que vai ao banco, por 60 s, cerca de 600 chamadas. Ela mede a mediana, o p95 e os erros, e fica bem dentro da cota. Com isso, fica registrado que 2 vezes o pico esperado não gera erro (recomendado: mede o caminho até o banco sem precisar da senha da conta de teste e sem gastar a cota)
B. Um teste de carga com sessão, em homologação: entrar com a conta de teste e abrir o painel com 10 pessoas simuladas por 5 minutos. Ele precisa da senha da conta de teste, que só existe no GitHub, e gasta mais cota
C. Não medir agora: registrar só o que já foi medido e deixar a carga para quando a produção passar de 50 pessoas ativas
X. Other (please specify)

[Answer]: A
