# Análise de Requisitos — Perguntas

Entradas: a descrição inicial do pedido, `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/rough-mockups/wireframes.md` e a sua revisão (R-01 a R-07), `ideation/approval-handoff/decision-log.md` (D-01 a D-38), a base de conhecimento do código (`business-overview`, `architecture`, `code-structure`) e `inception/practices-discovery/team-practices.md`.

## Já decidido (não perguntado de novo)

- Rendimentos no perfil: uma ou mais fontes, cada uma com um valor padrão que se repete; um mês pode ser ajustado, e a Divisão daquele mês usa o valor ajustado (D-22).
- Os organizadores guardam só saídas e a Divisão; toda entrada fica no perfil, e o saldo existe só no nível da pessoa (D-02).
- O saldo do mês é "saldo anterior + entradas − parte da pessoa nas saídas − aplicações"; pode ficar negativo, em destaque, sem bloquear nada (D-09, D-25).
- Uma despesa dividida desconta a cota de cada um pela Divisão; a individual desconta 100% de quem ela é; a do Pessoal desconta 100% da pessoa (D-08).
- Sem rendimentos configurados por alguém, a Divisão do mês espera e avisa quem falta (D-26). O consentimento e a visibilidade da renda continuam por organizador (constraint-register C-R3).
- Ao lançar: Dividida, Só minha ou Só de [nome], sempre começando em Dividida. Um gasto "Só de [nome]" espera a confirmação dessa pessoa e não desconta de ninguém até lá; na recusa, quem lançou escolhe entre Só minha, Dividida ou apagar (D-30, D-31).
- Cartão compartilhado por convite do dono; a compra à vista desconta no mês da fatura; a pessoa convidada vê as compras do Pessoal do dono só somadas (D-11).
- Pagamento e repasse da fatura são lançados à mão, podem ser menores que a fatura e não descontam o saldo de novo; sem cálculo de juros (D-12, D-07).
- VR/VA fica fora do saldo, do patrimônio e da Divisão, com lançamento à mão (D-10, D-15).
- As rendas e receitas de homologação são descartadas; a troca é feita numa entrega só (D-17; práticas Q3).
- O painel geral é a primeira tela; os rendimentos ficam num item do Perfil, com boas-vindas na primeira vez (D-27, D-28).

## Q1. [Produto] A partir de que mês o saldo acumulado começa a contar?

O saldo começa no patrimônio que a pessoa informa (D-09). Falta dizer de qual mês ele parte.

A. Do mês em que a pessoa informa o patrimônio; meses anteriores não têm saldo
B. De um mês que a pessoa escolhe, que pode ser no passado; o saldo é recalculado desde então com os gastos já lançados
C. Sempre do mês em que a conta foi criada
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Uma entrada avulsa (um freela, uma venda, um presente) conta na renda da Divisão?

As fontes de rendimento se repetem todo mês. Uma entrada avulsa aumenta o saldo da pessoa naquele mês.

A. Sim: toda entrada do mês, fonte ou avulsa, entra na renda da Divisão daquele mês
B. Não: só as fontes de rendimento entram na Divisão; a entrada avulsa só aumenta o saldo
C. A pessoa decide em cada entrada avulsa se ela conta na Divisão
D. Ainda não definido
X. Other (please specify)

[Answer]: B

## Q3. [Produto] O que acontece com um gasto "Só de [nome]" que a outra pessoa não confirma nem recusa?

Até a resposta, o gasto não desconta de ninguém (D-31). A revisão dos esboços apontou que falta prazo e lembrete (R-07).

A. Fica aguardando sem prazo; a pendência aparece no painel de quem precisa confirmar e, para quem lançou, no organizador
B. Depois de 7 dias sem resposta, volta para quem lançou decidir, como numa recusa
C. Depois de 7 dias sem resposta, vira Dividida automaticamente
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Se um gasto "Só de [nome]" já confirmado for editado depois, precisa de nova confirmação?

Hoje qualquer membro ativo do organizador pode editar qualquer lançamento.

A. Sim, quando muda o valor, a data ou de quem é o gasto; mudar só a descrição ou a categoria não pede de novo
B. Sim, qualquer mudança pede nova confirmação
C. Não; depois de confirmado, editar não pede confirmação de novo
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q5. [Produto] Para quem o dono pode compartilhar um cartão?

A revisão dos esboços apontou que isso não estava definido (R-04).

A. Só para quem já participa de um organizador compartilhado com o dono
B. Para qualquer pessoa, por email, mesmo sem conta (como o convite de organizador)
C. Só para os membros de um organizador que o dono escolhe ao compartilhar
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q6. [Produto] Quem pode lançar compras num cartão compartilhado?

A. O dono e a pessoa convidada (por exemplo, quando ela tem um cartão adicional)
B. Só o dono; a pessoa convidada acompanha
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q7. [Produto] Quem registra o repasse da parte da outra pessoa na fatura?

O repasse é o dinheiro que a pessoa convidada passa ao dono pela parte dela na fatura (D-12). A revisão apontou que isso não estava definido (R-04).

A. Qualquer um dos dois; o outro vê o registro
B. Só quem repassa (a pessoa convidada)
C. Só o dono, ao receber
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q8. [Produto] Um gasto pago com VR/VA aparece num organizador?

Por exemplo, um almoço do casal pago com o VR de uma pessoa. O VR/VA não entra no saldo nem na Divisão (D-10).

A. Não: o VR/VA tem a sua própria lista de gastos, fora dos organizadores
B. Sim: é lançado no organizador marcado como "pago com VR/VA", aparece na lista e no painel, mas não desconta do saldo nem entra na Divisão
C. Ainda não definido
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- O saldo acumulado começa no mês em que a pessoa informa o patrimônio; meses anteriores não têm saldo (Q1).
- Só as fontes de rendimento (com o ajuste do mês) entram na renda da Divisão; uma entrada avulsa só aumenta o saldo da pessoa (Q2).
- Um gasto "Só de [nome]" sem resposta fica aguardando sem prazo, sem descontar de ninguém; a pendência aparece no painel de quem precisa confirmar e, para quem lançou, no organizador (Q3).
- Um gasto "Só de [nome]" confirmado pede nova confirmação quando muda o valor, a data ou de quem é o gasto; mudar só a descrição ou a categoria não pede (Q4).
- O dono compartilha um cartão só com quem já participa de um organizador compartilhado com ele (Q5).
- O dono e a pessoa convidada podem lançar compras no cartão compartilhado (Q6).
- Qualquer um dos dois registra o repasse da fatura, e o outro vê o registro (Q7).
- Um gasto pago com VR/VA é lançado no organizador, marcado "pago com VR/VA": aparece na lista e no painel, mas não desconta do saldo nem entra na Divisão (Q8).
- Continua valendo tudo o que já estava decidido nas etapas anteriores, listado no início deste arquivo.

- Looks correct
- Request changes

[Answer]: Looks correct
