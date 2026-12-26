# Perguntas do Desenho Funcional — U4 Registro completo (`u4-ledger`)

**Entradas:** a U4 em `unit-of-work.md` (incluindo as decisões deixadas para esta unidade: cartão apagado, R-05, e o intervalo que a exportação garante, R-01), as histórias US2.2–US2.6, US2.9–US2.13 e a parte da U4 em US3.4, US4.7 e US6.2, os requisitos FR2, FR4 e FR5, os contratos e o que a U1, a U2 e a U3 já construíram.

## Q1. [Produto] Cartão que já tem compras parceladas

O Domain Design deixou para esta unidade decidir o que acontece quando a pessoa quer apagar um cartão que tem compras parceladas (R-05).

A. Arquivar: o cartão some das opções, e as compras continuam ligadas a ele
B. Só deixar apagar cartão sem compras; com compras, a opção não aparece
C. Apagar o cartão e manter as parcelas, sem cartão
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Meses que a exportação inclui dos recorrentes

Os recorrentes viram lançamentos mês a mês, quando o mês é aberto. A exportação (U5) precisa saber até onde gerar antes de ler (R-01).

A. De cada série, do mês de início até o mês atual
B. Só os últimos 12 meses
C. Do início da série até o fim de cada série, incluindo meses futuros
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Excluir uma ocorrência de um recorrente

FR4.3 define "só este mês" ou "este e os próximos" para editar, mas não diz nada sobre excluir.

A. Perguntar também "só este mês" ou "este e os próximos"
B. Excluir só aquela ocorrência
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Datas aceitas no registro

A pessoa pode mudar a data na linha "Hoje · Casa" (US2.3).

A. Qualquer data passada e até 12 meses no futuro
B. Só datas passadas e hoje
C. Qualquer data, sem limite
X. Other (please specify)

[Answer]: A
