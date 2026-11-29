# Análise de Requisitos — Perguntas

Já decidido nas etapas anteriores (não perguntado de novo): núcleo e fronteira do MVP (`scope-document.md`, `intent-backlog.md`), métricas e premissas aceitas (`intent-statement.md`), telas e fluxos (`wireframes.md`, `user-flow.md`), restrições (`constraint-register.md`), práticas e regras do projeto (`team-practices.md`). Estas perguntas fecham os pontos que as revisões deixaram em aberto e que dependem de uma decisão sua.

## Q1. [Produto] Quem pode fazer o quê dentro de um organizador compartilhado?

A revisão dos esboços apontou que os papéis "dono" e "membro" aparecem nas telas sem regra definida.

A. Todos os membros registram, editam e excluem qualquer lançamento; só quem criou o organizador (o dono) remove membros e apaga o organizador
B. Cada membro edita e exclui só os próprios lançamentos; só o dono remove membros e apaga o organizador
C. Todos os membros têm os mesmos poderes em tudo
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Produto] O que acontece com os lançamentos de quem sai de um organizador ou exclui a conta?

Afeta os totais dos outros membros e a LGPD (direito de exclusão).

A. Ficam no organizador sem dados pessoais, marcados como "ex-membro", para os totais não mudarem
B. São apagados junto com a saída ou a conta
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Como evitar que a falta da renda de alguém trave a divisão do mês?

Hoje cada membro informa a renda de cada mês, e a divisão só aparece quando todos informam.

A. Sugerir a renda do mês anterior, que a pessoa confirma ou altera, e avisar dentro do produto quem ainda não informou
B. Sugerir a renda do mês anterior, sem aviso
C. Sem sugestão: cada mês começa vazio, como está hoje
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Produto] O que entra na exportação em planilha (CSV)?

A revisão apontou o risco de expor dados de outros membros.

A. Os lançamentos de todos os organizadores de que a pessoa participa, sem a renda de ninguém
B. Só os lançamentos que a própria pessoa registrou, em qualquer organizador
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Produto] Em que mês cai a primeira parcela de uma compra parcelada?

A. No mês da compra, e as demais nos meses seguintes
B. No mês seguinte ao da compra, como costuma acontecer na fatura do cartão
C. Depende do dia de fechamento do cartão, que a pessoa informa
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q6. [Produto] Ao editar um lançamento recorrente (ex.: aluguel), o que muda?

A. O produto pergunta: "só este mês" ou "este e os próximos"
B. Sempre só o mês editado
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. [Operação] Qual meta de disponibilidade e velocidade vale para o MVP?

Os planos gratuitos não têm garantia de disponibilidade.

A. Disponibilidade no melhor esforço dos planos gratuitos, sem meta formal; telas principais carregam em até 3 segundos no celular com 4G
B. Meta de 99,5% de disponibilidade por mês, mais as telas em até 3 segundos
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Segurança] Por quanto tempo a pessoa continua conectada sem precisar entrar de novo?

Registro rápido pede que a pessoa não precise fazer login toda hora no celular.

A. Até 30 dias sem uso; ao voltar depois disso, entra de novo
B. Até 7 dias sem uso
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q9. [Produto] Onde a pessoa informa o dia de fechamento do cartão?

Em Q5 você escolheu que a primeira parcela depende do dia de fechamento do cartão. Isso pede um jeito de saber o fechamento de cada cartão, o que aumenta um pouco o MVP.

A. Cadastra cada cartão uma vez (nome e dia de fechamento) e escolhe o cartão ao registrar a compra parcelada
B. Informa o dia de fechamento em cada compra parcelada
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Permissões no organizador compartilhado: todos os membros registram, editam e excluem qualquer lançamento; só o dono (quem criou) remove membros e apaga o organizador. [Q1]
- Saída de membro ou exclusão de conta: os lançamentos ficam no organizador sem dados pessoais, como "ex-membro", e os totais não mudam. [Q2]
- Renda do mês: o produto sugere a renda do mês anterior, que a pessoa confirma ou altera, e avisa dentro do produto quem ainda não informou. [Q3]
- Exportação CSV: os lançamentos de todos os organizadores de que a pessoa participa, sem a renda de ninguém. [Q4]
- Compras parceladas: a primeira parcela depende do dia de fechamento do cartão; cada cartão é cadastrado uma vez (nome e dia de fechamento) e escolhido ao registrar a compra parcelada. [Q5, Q9]
- Edição de recorrente: o produto pergunta "só este mês" ou "este e os próximos". [Q6]
- Metas: disponibilidade no melhor esforço dos planos gratuitos, sem meta formal; telas principais em até 3 segundos no celular com 4G. [Q7]
- Sessão: a pessoa continua conectada por até 30 dias sem uso. [Q8]

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
