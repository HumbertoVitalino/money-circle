# Requisitos de escala — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- o desenho funcional de U4: `rules.md` (BR4.2, BR4.5, BR6.3, BR6.6) e `functional-spec.md` (F5 e "Desempenho");
- NFR1 de `requirements`, ADR-012 e os planos gratuitos da Vercel e do Supabase (restrições);
- a resposta Q1 de `nfr-requirements-questions.md`;
- os requisitos de escala de U1 a U3, que continuam valendo.

U4 guarda pouco (uma linha de patrimônio por pessoa e uma data no perfil) e lê muito: o saldo percorre todos os meses desde o início a cada abertura (ADR-012). O que cresce com o tempo é o número de meses; o que cresce com o produto é o número de organizadores de fundo.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR1.41 | O custo do saldo cresce com os meses, não com os gastos um a um. | As três leituras do saldo (NFR1.35) devolvem somas por mês, organizador, categoria e regra, não gastos. O volume de referência usa 15 categorias por organizador; com 36 meses e os 4 organizadores da pessoa, a resposta da função restrita tem no máximo 36 × 4 × 15 × 3 regras = 6.480 linhas, qualquer que seja o número de gastos. Teste de integração confere esse teto com o volume de referência e confere que dobrar os gastos não muda o número de linhas. | ADR-012, F5, Q1, revisão 1 |
| NFR1.42 | Há um limite conhecido para o cálculo na leitura. | O teste de NFR1.32 também roda com 60 meses e registra o tempo no relatório do CI. Se o tempo de 36 meses passar de 1 s, ou o de 60 meses passar de 2 s, o resumo guardado por mês entra antes das telas (ADR-012). Sem esse sinal, nenhum resumo é guardado em U4. | ADR-012, BR4.5 |
| NFR1.43 | Os organizadores de outras pessoas não pesam. | Com os 1.000 organizadores de fundo, as leituras de U4 ficam dentro das metas de NFR1.32 a NFR1.38; o filtro por organizador da pessoa vem antes do filtro por mês nos planos (NFR1.39). | Q1, NFR1.39 |
| NFR1.44 | As Pendências têm teto. | As listas de para confirmar e de recusados leem no máximo 100 itens cada, o teto de NFR1.22 de U3; quando uma chega a 100, a contagem diz "100 ou mais" e a tela diz "Mostrando os 100 mais recentes". As esperas de BR6.3 vêm de `listWaitingSplits(from, to)`, que devolve no máximo um item por organizador e mês. Teste de integração com 150 pendências: a lista traz 100 e a contagem diz "100 ou mais". | BR6.3, BR6.6, NFR1.22, revisão 1 |
| NFR1.45 | Sem custo de infraestrutura novo. | Nenhum serviço, fila, tarefa agendada, cache ou banco novo. A tabela nova cresce uma linha por pessoa, desprezível perto do limite do plano gratuito do Supabase. | restrições de requirements |
