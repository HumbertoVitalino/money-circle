# Registro de Decisões da Ideação

Entradas: as perguntas respondidas de cada etapa da Ideação (`ideation/*/*-questions.md`) e os artefatos que as consolidam: `intent-statement.md`, `stakeholder-map.md`, `competitive-analysis.md`, `build-vs-buy.md`, `feasibility-assessment.md`, `constraint-register.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`.

Todas as decisões abaixo foram suas, nas perguntas de cada etapa, e confirmadas no resumo antes de cada documento.

## Captura da Intenção

| ID | Decisão | Origem |
|----|---------|--------|
| D-01 | O problema tem duas faces: a renda e o patrimônio são da pessoa, não do organizador; e falta um painel com todos os organizadores | intent-capture Q1 |
| D-02 | Toda entrada fica no perfil; os organizadores guardam só saídas e a Divisão; o saldo existe só no nível da pessoa | intent-capture Q2 |
| D-03 | Ordem de entrega: núcleo (perfil, saldo, painel), investimentos, VR/VA; cartão compartilhado, gastos de outro membro e pagamento da fatura também entram | intent-capture Q3 |
| D-04 | Público: toda pessoa usuária; o casal que divide pela renda é o caso de referência | intent-capture Q4 |
| D-05 | Três métricas de sucesso: renda informada uma vez, saldo que fecha em centavos, painel com organizador e categoria de cada gasto | intent-capture Q5 |
| D-06 | Você decide; quem testa em homologação só opina; sem relatório de andamento | intent-capture Q7, Q8 |
| D-07 | Fora: correções da homologação, login com Google e recorrentes com quantidade de meses (frente de correções); juros do cartão. A produção só sai com o VR/VA | intent-capture Q9 |
| D-08 | Uma despesa compartilhada desconta a cota da pessoa pela Divisão; a individual, 100% de quem ela é; a do Pessoal, 100% da pessoa | intent-capture Q11 |
| D-09 | O saldo acumulado começa no patrimônio informado e passa para o mês seguinte, menos as aplicações | intent-capture Q12 |
| D-10 | VR/VA não conta como dinheiro: fora do saldo, do patrimônio e da Divisão | intent-capture Q13 |
| D-11 | Cartão compartilhado por convite do dono; compra à vista desconta no mês da fatura; compras do Pessoal do dono só somadas para a pessoa convidada | intent-capture Q15 |
| D-12 | Pagamento e repasse da fatura são lançados à mão, podem ser menores que a fatura e não descontam o saldo de novo | intent-capture Q16 |

## Pesquisa de Mercado

| ID | Decisão | Origem |
|----|---------|--------|
| D-13 | Diferencial: divisão proporcional à renda com visão pessoal consolidada; VR/VA é complemento | market-research Q2 |
| D-14 | Uso por você agora, depois por pessoas próximas; lançamento público só no futuro; sem investimento | market-research Q3 |
| D-15 | VR/VA com lançamento manual; agregador ou parceria investigados depois, sem travar a produção | market-research Q4 |
| D-16 | Open Finance numa frente futura; rendimentos, patrimônio e investimentos à mão agora | market-research Q5, Q6 |

## Viabilidade

| ID | Decisão | Origem |
|----|---------|--------|
| D-17 | As rendas e receitas já lançadas em homologação são descartadas | feasibility Q1 |
| D-18 | A política de privacidade é atualizada nesta frente, e toda conta aceita de novo | feasibility Q2 |
| D-19 | Orçamento zero, nos planos gratuitos | feasibility Q3 |
| D-20 | Sem prazo fixo | feasibility Q4 |
| D-21 | Cada fatia vai para homologação assim que fica pronta; a produção recebe tudo junto no fim | feasibility Q5 |

## Definição de Escopo

| ID | Decisão | Origem |
|----|---------|--------|
| D-22 | Cada fonte de rendimento tem um valor padrão que se repete; um mês pode ser ajustado, e a Divisão daquele mês usa o ajustado | scope-definition Q1 |
| D-23 | Gastos de outro membro entram no núcleo; cartão e fatura logo depois, antes dos investimentos | scope-definition Q2, Q3 |
| D-24 | Nada fica para depois da produção | scope-definition Q4 |
| D-25 | O saldo pode ficar negativo, em destaque, sem bloquear nada | scope-definition Q5 |
| D-26 | Sem rendimentos configurados por alguém, a Divisão do mês espera e avisa quem falta | scope-definition Q6 |

## Esboços de Tela

| ID | Decisão | Origem |
|----|---------|--------|
| D-27 | O painel geral é a primeira tela depois de entrar | rough-mockups Q1 |
| D-28 | Rendimentos e patrimônio num item do Perfil, com um passo de boas-vindas na primeira vez | rough-mockups Q2 |
| D-29 | O ajuste do mês é feito no painel geral | rough-mockups Q3 |
| D-30 | Três opções lado a lado ao lançar (Dividida / Só minha / Só de [nome]), sempre começando em Dividida | rough-mockups Q4, Q9 |
| D-31 | Regra nova: um gasto "Só de [nome]" precisa da confirmação da outra pessoa e não desconta de ninguém até lá; na recusa, quem lançou decide entre Só minha, Dividida ou apagar | rough-mockups Q4, Q10 |
| D-32 | O painel começa pelo saldo do mês; cartões, investimentos e VR/VA são seções e blocos do painel | rough-mockups Q5, Q6, Q7 |
| D-33 | O topo do organizador mostra o total de saídas do mês e a parte da pessoa nelas | rough-mockups Q8 |
| D-34 | Os esboços foram aprovados com sete pontos em aberto da revisão, aceitos como risco | rough-mockups, aprovação |

## Aprovação e Passagem

| ID | Decisão | Origem |
|----|---------|--------|
| D-35 | Seguir para a Concepção com as quatro fatias | approval-handoff Q1 |
| D-36 | As respostas do RAID para os riscos de maior impacto bastam | approval-handoff Q2 |
| D-37 | Os pontos em aberto dos esboços se resolvem nos Requisitos e nos Esboços Refinados | approval-handoff Q3 |
| D-38 | Uma fatia só começa depois do uso da anterior em homologação por você e por quem testa | approval-handoff Q4 |

## Decisões deixadas para depois

| Decisão | Onde | Origem |
|---------|------|--------|
| Onde guardar os dados da pessoa: no organizador Pessoal ou isolados por dono | Design de domínio | feasibility-assessment, risco 1; raid-log R7 |
| Casos de borda: convidado ainda sem conta, fim do compartilhamento do cartão | Requisitos | raid-log I2 |
| Prazo, lembrete e efeito na Divisão e na fatura de um gasto aguardando confirmação | Requisitos | revisão dos esboços; approval-handoff Q3 |

## Assumptions & Open Questions

None.
