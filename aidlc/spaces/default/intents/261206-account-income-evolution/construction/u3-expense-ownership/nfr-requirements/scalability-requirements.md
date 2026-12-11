# Requisitos de escala — U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho funcional de U3: `rules.md` (BR5.2, BR6.1 e BR7.5) e `functional-spec.md` (F2, F5 e F7);
- NFR1 de `requirements` e os planos gratuitos da Vercel e do Supabase (restrições);
- a resposta Q1 de `nfr-requirements-questions.md`;
- os requisitos de escala de U1 e U2, que continuam valendo.

U3 não muda a escala do produto: os gastos continuam nas mesmas tabelas, e as colunas novas cabem nas linhas que já existem. O que cresce é o número de linhas tocadas por uma resposta, por uma saída e pelas leituras de pendência.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR1.27 | Uma resposta toca um número limitado de linhas. | A resposta muda no máximo o gasto, a série ou compra dele e as ocorrências ou parcelas dela que esperam a mesma pessoa: até 24 parcelas, ou as ocorrências já escritas da série (36 no volume de referência). Teste de integração com o maior grupo do volume de referência. | BR5.2, Q1 |
| NFR1.28 | As leituras de pendência não crescem com o total de gastos. | As listas de NFR1.22 leem pelos índices parciais de NFR1.31 só os gastos na situação procurada; com 1.000 organizadores de fundo, o tempo fica dentro de NFR1.22. Conferido pelo teste de plano de NFR1.25. | BR7.5, NFR1.22 |
| NFR1.29 | A saída não varre o organizador. | A reação à saída (BR6.1) encontra os gastos que esperavam a pessoa pelo índice parcial de `owner_membership_id` com `pending` (NFR1.31), e fica dentro de NFR1.24 com o volume de referência. | BR6.1, NFR1.24 |
| NFR1.30 | Sem custo de infraestrutura novo. | Nenhum serviço, fila, tarefa agendada ou banco novo. O tamanho das colunas novas é desprezível perto do limite do plano gratuito do Supabase. | restrições de requirements |
