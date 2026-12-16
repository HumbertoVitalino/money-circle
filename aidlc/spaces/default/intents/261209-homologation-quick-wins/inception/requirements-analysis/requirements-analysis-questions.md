# Perguntas de requisitos: ajustes rápidos da homologação

Base: o pedido de 2026-12-09 e a varredura focada do código (`aidlc/spaces/default/codekb/money-circle/`).

## Q1: Até onde a seta ">" avança

Hoje nenhuma tela passa do mês atual. Você pediu para ir "até a última parcela", mas uma conta nova que começa no mês que vem ainda não tem nenhum lançamento para abrir esse caminho.

A. Sempre até o mês seguinte, e mais adiante até o último mês com lançamento ou parcela
B. Só até o último mês com lançamento ou parcela (o mês seguinte só abre depois de lançar algo com data nele)
C. Até 12 meses à frente, sempre
X. Other (please specify)

[Answer]: A

## Q2: Em quais telas os meses futuros aparecem

Na Início e no Resumo você vê e lança as contas. O Painel (patrimônio e saldo) e a Divisão calculam sobre a renda informada no mês, e mês futuro neles pede regras novas.

A. Início e Resumo agora; Painel e Divisão continuam até o mês atual
B. Todas as telas com setas de mês (Início, Resumo, Painel e Divisão)
C. Só a Início
X. Other (please specify)

[Answer]: A

## Q3: Contas fixas nos meses futuros

Hoje, abrir um mês na Início cria nesse mês as ocorrências das contas fixas (recorrentes). Num mês futuro isso faria as contas fixas aparecerem já lançadas. A exportação hoje nunca traz mês futuro.

A. As contas fixas aparecem nos meses futuros (criadas ao abrir o mês, como hoje), e a exportação continua só até o mês atual
B. As contas fixas só aparecem quando o mês chega; mês futuro mostra só o que foi lançado com data nele e as parcelas
X. Other (please specify)

[Answer]: A

## Q4: Valor da parcela na compra parcelada

Hoje só se digita o total, e o banco divide pelas parcelas, com o resto na última.

A. Uma escolha "Valor total | Valor da parcela" no formulário; com o valor da parcela, a tela mostra o total (parcela × número de parcelas) antes de salvar
B. Sempre digitar o valor da parcela, mostrando o total calculado
X. Other (please specify)

[Answer]: A
