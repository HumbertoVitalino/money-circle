# Backlog da Intenção

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md`, `scope-document.md`, `scope-definition-questions.md` (Q1 a Q6).

Priorização: MoSCoW. Tudo é **Must** para a produção (Q4); a ordem das fatias vem das dependências e da sua escolha (Q2, Q3).

| ID | Item (proto-unidade) | MoSCoW | Fatia | Depende de | Valor para a pessoa |
|----|----------------------|--------|-------|------------|---------------------|
| IB-01 | Rendimentos e patrimônio no perfil: fontes, valor padrão que se repete, ajuste por mês | Must | 1 | — | Informar a renda uma vez e ver o próprio patrimônio |
| IB-02 | Entradas só no perfil: organizadores passam a guardar só saídas; rendas e receitas atuais descartadas | Must | 1 | IB-01 | Fim da renda repetida em cada organizador |
| IB-03 | Divisão com a renda do perfil, consentimento e visibilidade por organizador, espera e aviso de quem falta | Must | 1 | IB-01 | A Divisão do casal sem digitar a renda em cada organizador |
| IB-04 | De quem é cada gasto: Dividida / Só minha / Só da outra pessoa | Must | 1 | IB-03 | Lançar o gasto da outra pessoa, como na planilha |
| IB-05 | Saldo acumulado mês a mês, com a cota de cada saída, saldo negativo em destaque | Must | 1 | IB-01, IB-03, IB-04 | Saber quanto dinheiro sobra de verdade e quanto passa para o mês seguinte |
| IB-06 | Painel geral de todos os organizadores | Must | 1 | IB-05 | Ver de onde vem cada gasto e com o que se gasta mais |
| IB-07 | Cartão compartilhado por convite, com visibilidade no painel da pessoa convidada | Must | 2 | IB-06 | O casal acompanha o mesmo cartão |
| IB-08 | Fatura, pagamento e repasse, sem contagem dupla e sem juros calculados | Must | 2 | IB-07 | Saber se a fatura está paga e quanto falta repassar |
| IB-09 | Investimentos em caixinhas à mão | Must | 3 | IB-05 | Separar o que foi investido do saldo disponível |
| IB-10 | VR/VA: saldos separados, gastos à mão, onde e com que frequência é gasto | Must | 4 | IB-06 | Entender o uso do benefício sem misturar com o dinheiro |
| IB-11 | Política de privacidade (e termos, se preciso) atualizada | Must | 4 | IB-01 a IB-10 | Base legal para os novos dados financeiros antes da produção |

## Caminho crítico

IB-01 → IB-03 → IB-04 → IB-05 → IB-06 → IB-07 → IB-08 → IB-09 → IB-10 → IB-11 → produção.

## Observação de priorização

Com 100% dos itens como Must, a regra prática de deixar até 60% da capacidade para itens obrigatórios não é atendida (prioritization-frameworks). A compensação é que não há prazo fixo (constraint-register C-O5) e cada fatia vai para homologação assim que fica pronta (C-O3).

## Assumptions & Open Questions

None.
