# Requisitos de desempenho — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `functional-spec.md` (F1 a F12) e `rules.md` (BR1.1 a BR5.6) de U1;
- NFR1 de `requirements`;
- contratos 1, 11 e 16 de `contract-summary`;
- a stack atual (`technology-stack`): Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`;
- a resposta Q1 de `nfr-requirements-questions.md`.

As metas de desempenho da primeira entrega continuam valendo. As de baixo trocam ou acrescentam o que U1 muda.

**Como as metas de servidor são medidas:** no teste de integração, contra o Supabase local do `npm run verify` (na sua máquina e no CI), com 10 execuções de aquecimento e 100 medidas. O p95 é o 95º menor tempo das 100. A meta da tela (3 s no 4G) continua conferida pelo Lighthouse da homologação.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.1 | A aba Divisão continua utilizável em até 3 segundos no 4G, agora lendo as fontes do perfil. | `app.month_split` responde em até 400 ms no servidor em 95% das vezes, com 10 membros, 20 fontes por membro, 24 mudanças de valor por fonte e 10.000 lançamentos no organizador. Medido em teste de integração depois de `VACUUM ANALYZE`. | NFR1, F7, BR2.1 |
| NFR1.2 | Perfil > Rendimentos abre rápido. | A lista das fontes e a renda do mês respondem em até 300 ms no servidor em 95% das vezes, com 20 fontes abertas, 20 encerradas e 24 mudanças por fonte. | NFR1, F5 |
| NFR1.3 | Criar, mudar, encerrar e excluir uma fonte respondem rápido. | Até 300 ms no servidor em 95% das vezes, incluindo a trava da pessoa (BR2.8). | NFR1, F1 a F4 |
| NFR1.4 | O congelamento cabe na transação da saída (Q1). | Com 10 membros, 36 meses desde a criação do organizador e 10.000 lançamentos, o congelamento acrescenta até 1 s à saída. Medido em teste de integração. | NFR1, BR2.7, Q1 |
| NFR1.5 | O registro rápido continua com o mesmo caminho mínimo, agora sem a escolha entre entrada e saída. | Os testes ponta a ponta do registro rápido da primeira entrega continuam passando, com uma ação a menos. | NFR1, F11 |

**Migração.** A migração única não tem meta de tempo. Os dois bancos são pequenos, e ela roda uma vez, no merge, fora do uso normal.
