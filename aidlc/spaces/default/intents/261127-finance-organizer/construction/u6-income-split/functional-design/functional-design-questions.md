# Perguntas do Desenho Funcional — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- A U6 em `unit-of-work.md`, incluindo a decisão deixada para esta unidade: a divisão de meses passados quando um membro sai (R-03).
- As histórias US5.1–US5.6 e a parte da U6 em US3.4, US4.5–US4.7 e US6.2.
- Os requisitos FR8.1–FR8.9 e NFR7.
- O IncomeSplit em `components.md` e os contratos em `contract-summary.md`.
- O que a U3 e a U4 já construíram: ex-membro, `MembershipEnded`, e séries e parcelas que copiam os atributos do lançamento.

## Q1. [Produto] A divisão de meses passados quando alguém sai do organizador

Quando um membro sai, é removido ou exclui a conta, a renda dele é apagada (FR9.2, NFR7). Sem essa renda, os meses passados em que ele participou da divisão não podem mais ser recalculados (R-03).

A. Guardar o resultado: ao sair, os meses já fechados em que ele participou ficam com as proporções e as cotas congeladas, sem o valor das rendas, e continuam visíveis para quem ficou
B. Não guardar: os meses passados recalculam só com quem ficou, e as cotas desses meses mudam
C. Não guardar: os meses passados em que ele participou mostram "Esta divisão não pode mais ser mostrada"
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Quem entra na divisão de um mês

Os membros mudam com o tempo. Falta decidir quem precisa informar a renda e entra nas cotas de um mês.

A. Quem é membro ativo hoje; um membro novo precisa informar a renda dos meses passados que quiser ver divididos
B. Quem era membro ativo em algum dia daquele mês; quem entrou depois não aparece nos meses anteriores à entrada
C. Quem era membro ativo no último dia do mês (ou hoje, para o mês atual)
X. Other (please specify)

[Answer]: A

## Q3. [Compliance] Base legal do uso da renda (NFR7)

A renda é dado pessoal financeiro, e a base legal do seu uso precisa ficar registrada (NFR7).

A. Consentimento: na primeira vez que informa a renda num organizador, a pessoa marca "Concordo em usar minha renda só para calcular a divisão deste organizador"; o aceite e a data ficam registrados, e retirar o consentimento apaga as rendas dela ali
B. Execução do serviço pedido: a pessoa vê um aviso fixo no diálogo de renda, sem caixa para marcar; o produto registra a data em que ela viu o aviso
X. Other (please specify)

[Answer]: A
