# Perguntas — Requisitos do pacote de usabilidade

**De onde vem este trabalho:** a revisão de usabilidade de 2026-12-09, feita no app local como uma pessoa nova e como um casal (prints em `.ux-review/shots/`). Você escolheu, para este primeiro pacote, os itens 1, 3, 4, 5, 6, 7 e 9 da lista. O acerto entre membros (item 2) fica para um trabalho próprio logo em seguida. O pedido registrado no início deste trabalho ("sim, implemente de maneira agil") é a sua resposta a essa proposta.

**Já decidido, sem perguntar de novo:**
- **Boas-vindas (item 5).** A produção nunca foi publicada, então ninguém "migrou" da versão anterior. O texto passa a falar com quem acabou de chegar, sem distinguir conta nova de conta antiga.
- **Gasto aguardando confirmação (item 9).** No painel, ele mostra o valor de verdade, em cinza, com "aguardando confirmação", em vez de "R$ 0,00". A soma da parte da pessoa não muda.
- **Botão "Registrar" (item 6).** Quando ele está apagado, o formulário diz o que falta ("Digite um valor", "Escolha uma categoria", "Escolha o cartão das parcelas").
- **Testes.** A conferência de homologação e os testes ponta a ponta que conferem o texto do aviso, o caminho por "Mais opções" e o título das boas-vindas são atualizados junto com as mudanças.

---

## Q1. [Escopo] Compra no cartão que "some" (item 1)

Uma compra parcelada cai numa fatura futura. Hoje, depois de registrar, ela não aparece na lista do mês, no cartão nem na fatura atual. Há duas partes. O aviso com link para a fatura certa é só de tela. Já mostrar no cartão a fatura aberta de verdade e o total comprometido nos próximos meses exige uma leitura nova no banco: migração, dublê em memória e teste de equivalência.

A. Só o aviso agora: "Compra lançada na fatura de jan/2027", com "Ver fatura", que abre aquela fatura. A fatura aberta e o comprometido no cartão ficam para depois (recomendado: resolve o "sumiu" já, sem migração)
B. As duas partes neste pacote: o aviso com link, e o cartão mostrando a fatura aberta e o total comprometido nos próximos meses
C. Só a parte do cartão (fatura aberta e comprometido), sem mudar o aviso
X. Other (please specify)

[Answer]: A
## Q2. [Produto] Itens da barra de navegação embaixo (item 4)

A barra fica fixa embaixo nas telas principais. "Lançamentos" abre o organizador em uso (Pessoal ou um compartilhado), com as abas que ele já tem: Resumo, Divisão e Membros.

A. Painel · Lançamentos · Cartões · Perfil (recomendado: os quatro destinos que hoje ficam escondidos)
B. Painel · Lançamentos · Cartões · Pendências · Perfil
C. Painel · Lançamentos · Perfil (Cartões continua dentro de Perfil)
X. Other (please specify)

[Answer]: A
## Q3. [Produto] Em qual organizador o "+" do painel lança (item 3)

O formulário de gasto já mostra "Hoje · Pessoal" e permite trocar o organizador.

A. No último organizador em que a pessoa lançou, e ela pode trocar no próprio formulário (recomendado: o mesmo comportamento da Início)
B. Sempre no Pessoal, com troca no formulário
C. Pergunta o organizador antes de abrir o formulário
X. Other (please specify)

[Answer]: A
## Q4. [Produto] Categoria já marcada no formulário (item 6)

Hoje nenhuma categoria vem marcada, e o botão fica apagado até a pessoa escolher uma.

A. Nenhuma marcada, mas o formulário diz "Escolha uma categoria" quando falta (recomendado: evita gasto na categoria errada sem a pessoa perceber)
B. Já vem marcada a categoria mais usada pela pessoa naquele organizador
X. Other (please specify)

[Answer]: A
## Q5. [Produto] Escolher o cartão no formulário (item 7)

Hoje o cartão fica dentro de "Mais opções", e o padrão é "Sem cartão".

A. Quando a pessoa tem algum cartão, aparece um chip "Cartão" visível, ao lado de "Hoje · Pessoal", que lembra a última escolha (cartão ou sem cartão) (recomendado: quem usa cartão não precisa abrir "Mais opções" toda vez)
B. Chip visível, mas sempre começando em "Sem cartão"
C. Deixar como está, dentro de "Mais opções"
X. Other (please specify)

[Answer]: A