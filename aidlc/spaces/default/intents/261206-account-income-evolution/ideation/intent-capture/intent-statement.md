# Declaração da Intenção — Dinheiro no nível da pessoa

## Declaração do problema (Problem Statement)

O pedido nasceu como correções e melhorias da primeira entrega, que hoje está em homologação, com o login com Google em teste. [desc]

O problema central tem duas faces. Primeiro, a renda e o patrimônio são da pessoa, mas hoje são informados dentro de cada organizador, e por isso o mesmo salário é digitado várias vezes e os valores podem ficar diferentes. Segundo, a pessoa não tem uma visão única do próprio dinheiro somando todos os organizadores de que participa. [Q1]

O salário de cada membro de um casal não pertence ao organizador do casal: ele continua existindo para todas as despesas da pessoa. [Q1]

## Cliente-alvo (Target Customer)

- Toda pessoa usuária do produto, inclusive quem usa só o organizador Pessoal. [Q4]
- O caso de referência continua sendo o casal que divide as despesas pela renda de cada um. [Q4]

## O que a pessoa passa a ter

- **Rendimentos e patrimônio no perfil:** a pessoa diz como funcionam os seus rendimentos, com uma ou mais entradas no mês (por exemplo, o salário pago duas vezes), e informa o patrimônio que possui. A Divisão dos organizadores compartilhados usa essa renda. [Q10]
- **Toda entrada fica no perfil:** os organizadores guardam só saídas e a Divisão; o saldo existe só no nível da pessoa. [Q2]
- **Saídas descontam do dinheiro da pessoa:** uma despesa compartilhada desconta a cota da pessoa pela Divisão, quem quer que tenha pago; uma despesa individual desconta 100% de quem ela é; uma despesa do Pessoal desconta 100% da pessoa. [Q11]
- **Saldo acumulado mês a mês:** começa no patrimônio informado; o saldo do mês seguinte é o saldo anterior mais as entradas, menos a parte da pessoa nas saídas, menos o que foi aplicado em investimentos. [Q12]
- **Painel geral:** uma visão de tudo o que acontece em todos os organizadores da pessoa, mostrando de onde vem cada gasto e com o que ela gasta mais. [Q1] [Q5]
- **Investimentos:** a pessoa pode aplicar parte do saldo em investimentos, e esse valor sai do saldo disponível. [Q3] [Q12]
- **VR/VA:** saldos separados que não contam como dinheiro: não entram no saldo, no patrimônio nem na renda da Divisão. O objetivo é entender onde e com que frequência o benefício é gasto. A ideia é atualizar os valores a partir do extrato do benefício com um botão "Atualizar valores"; a viabilidade disso será verificada na pesquisa de mercado e, sem ela, o VR/VA entra com lançamento manual. [Q13]
- **De quem é cada gasto:** num organizador compartilhado, um gasto pode ser dividido, só de quem lançou ou só da outra pessoa, como na planilha que está virando o sistema. [Q14]
- **Cartão compartilhado:** o dono do cartão convida a outra pessoa, que passa a acompanhar o cartão também no painel geral. Uma compra à vista no cartão desconta no mês da fatura. A pessoa convidada vê o total da fatura, os gastos do organizador compartilhado e os dela em detalhe; as compras do Pessoal do dono aparecem só somadas. [Q15]
- **Pagamento da fatura e repasse:** lançados à mão e ligados à fatura, inclusive quando o pagamento é menor que ela; a fatura mostra se está paga, paga em parte ou em aberto, e quanto da parte da outra pessoa já foi repassado. Como as compras já descontam a parte de cada um, pagamento e repasse não descontam o saldo de novo. [Q16]

## Ordem de entrega

1. Perfil de rendimentos, saídas descontando do saldo da pessoa, saldo acumulado e painel geral. [Q3]
2. Investimentos. [Q3]
3. VR/VA. [Q3]

O cartão compartilhado, os gastos individuais de outro membro e o pagamento da fatura também entram nesta frente. [Q3]

## Métricas de sucesso (Success Metrics)

- A pessoa informa os rendimentos uma única vez, no perfil, e eles valem para todos os organizadores dela e para a Divisão. [Q5]
- O saldo de cada mês fecha exatamente como "saldo anterior + entradas − parte da pessoa nas saídas − aplicações em investimentos". [Q5]
- O painel geral mostra, numa única tela, de qual organizador e de qual categoria vem cada gasto. [Q5]

## Gatilho da iniciativa (Initiative Trigger)

- O uso em homologação mostrou que o modelo atual não reflete como as pessoas pensam o próprio dinheiro. [Q6]
- Mudar agora é mais barato do que depois que a produção tiver dados reais de usuários. [Q6]

## Initial Scope Signal

- Plano do trabalho (workflow-selected): `feature`. [scope]
- Limite do produto confirmado: as correções pontuais da homologação, inclusive do login com Google, e os gastos recorrentes com quantidade de meses ficam para uma frente de correções separada. [Q9]
- O cálculo de juros do cartão fica de fora; juros, quando houver, são lançados como uma despesa. [Q9] [Q16]
- A primeira versão em produção só sai com o VR/VA. [Q9]

## Assumptions & Open Questions

None.
