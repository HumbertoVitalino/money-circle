# Aprovação e Passagem — Perguntas

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/intent-capture/stakeholder-map.md`, `ideation/market-research/competitive-analysis.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md`, `ideation/feasibility/raid-log.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`, `ideation/rough-mockups/wireframes.md`.

## Já decidido nas etapas anteriores (não perguntado de novo)

- Quem decide é você; quem testa em homologação só opina (stakeholder-map; intent-capture Q7).
- Orçamento zero, nos planos gratuitos, e sem prazo fixo (feasibility Q3, Q4).
- O momento é de validar o MVP, primeiro para você e depois para pessoas próximas; o diferencial é a divisão proporcional à renda com a visão pessoal consolidada (market-research Q2, Q3).
- Projeto solo, com a Formação do Time pulada: não há equipes a montar.

## Q1. [Produto] Qual é a recomendação para esta frente?

Os achados até aqui: viável sem tecnologia nova (feasibility-assessment), quatro fatias com tudo obrigatório para a produção (scope-document) e esboços aprovados.

A. Seguir para a Concepção com as quatro fatias, como está no escopo
B. Seguir só com a fatia 1 (núcleo) por agora e decidir as outras depois de vê-la em homologação
C. Não seguir agora
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Produto] As respostas previstas para os riscos de maior impacto bastam?

Os quatro riscos de impacto alto ou de probabilidade alta do RAID: vazamento no cartão compartilhado (R1), contagem dupla de pagamento e repasse (R2), saldo acumulado errado depois de mudar um mês antigo (R3) e a regra de isolamento por organizador não cobrir os dados da pessoa (R7).

A. Bastam: seguem para os requisitos como estão no RAID
B. Bastam, e além disso cada um vira um teste automático obrigatório no CI antes da fatia que o contém ir para homologação
C. Quero revisar algum deles antes de seguir (diga qual)
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Onde se resolvem as lacunas que a revisão dos esboços apontou?

Você aprovou os esboços com sete pontos em aberto, entre eles: os exemplos de valores que não batem entre as telas, a tela de quem lançou um gasto que foi recusado, o prazo de um gasto "aguardando confirmação" e o convite do cartão.

A. Nos Requisitos (as regras) e nos Esboços Refinados (as telas), as próximas etapas que cuidam disso
B. Agora, voltando aos esboços antes da passagem
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Entrega] O que precisa acontecer antes de começar a fatia seguinte?

Cada fatia vai para homologação assim que fica pronta (constraint-register C-O3), e quem testa em homologação opina (stakeholder-map).

A. Você e quem testa usam a fatia em homologação, e só então a próxima começa
B. Você confere sozinho em homologação, e a próxima começa logo depois
C. A próxima começa sem esperar; o uso em homologação corre em paralelo
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Recomendação: seguir para a Concepção com as quatro fatias, como está no escopo (Q1).
- Os riscos de maior impacto (vazamento no cartão compartilhado, contagem dupla, saldo acumulado e isolamento dos dados da pessoa) seguem para os requisitos com as respostas previstas no RAID (Q2).
- Os sete pontos em aberto dos esboços se resolvem nos Requisitos e nos Esboços Refinados (Q3).
- Uma fatia só começa depois que você e quem testa usarem a anterior em homologação (Q4).
- Continua valendo: você decide, quem testa opina; orçamento zero e sem prazo fixo; projeto solo.

- Looks correct
- Request changes

[Answer]: Looks correct
