# Documento de Escopo — Dinheiro no nível da pessoa

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md`, `ideation/feasibility/raid-log.md`, `scope-definition-questions.md` (Q1 a Q6).

## Objetivo

Levar o dinheiro da pessoa (rendimentos, patrimônio, saldo, investimentos e VR/VA) para o nível da conta, com um painel geral de todos os organizadores, mantendo a divisão proporcional à renda no casal como diferencial (intent-statement; competitive-analysis).

## Dentro do escopo

| Capacidade | Regras de escopo já decididas | Origem |
|------------|-------------------------------|--------|
| Rendimentos e patrimônio no perfil | Uma ou mais fontes por mês; cada fonte tem um valor padrão que se repete; num mês específico o valor pode ser ajustado, e a Divisão daquele mês usa o ajustado | intent-statement; Q1 |
| Toda entrada no perfil | Organizadores guardam só saídas e a Divisão; o saldo existe só no nível da pessoa | intent-statement |
| Divisão com a renda do perfil | Consentimento e visibilidade continuam por organizador; quem ainda não configurou os rendimentos faz a Divisão do mês esperar, com aviso de quem falta | intent-statement; constraint-register C-R3; Q6 |
| De quem é cada gasto | Dividida / Só minha / Só da outra pessoa; a despesa compartilhada desconta a cota de cada um pela Divisão | intent-statement |
| Saldo acumulado | Começa no patrimônio informado; saldo seguinte = anterior + entradas − parte da pessoa nas saídas − aplicações; pode ficar negativo, em destaque, sem bloqueio | intent-statement; Q5 |
| Painel geral | Todos os organizadores da pessoa; de qual organizador e de qual categoria vem cada gasto | intent-statement |
| Cartão compartilhado | Por convite do dono; visível no painel da pessoa convidada; compra à vista desconta no mês da fatura; compras do Pessoal do dono só somadas | intent-statement; constraint-register C-R4 |
| Fatura, pagamento e repasse | Lançados à mão; situação paga, paga em parte ou em aberto; não descontam o saldo de novo; sem juros calculados | intent-statement |
| Investimentos | Caixinhas à mão: aplicar, resgatar, atualizar o valor; aplicar tira do saldo, resgatar devolve | intent-statement; build-vs-buy |
| VR/VA | Saldos separados, fora do saldo, do patrimônio e da Divisão; lançamento à mão; onde e com que frequência é gasto | intent-statement; build-vs-buy |
| Textos legais | Política de privacidade (e termos, se preciso) atualizada antes da produção; toda conta aceita de novo | constraint-register C-R2 |
| Dados atuais | Rendas e receitas de homologação descartadas | constraint-register C-D1 |

## Fora do escopo

| Item | Para onde vai | Origem |
|------|---------------|--------|
| Correções pontuais da homologação, login com Google | Frente de correções separada | intent-statement |
| Recorrentes com quantidade de meses | Frente de correções separada | intent-statement |
| Cálculo de juros do cartão | Juros são lançados como despesa | intent-statement |
| Open Finance (bancos, investimentos) | Frente futura, quando houver investimento | build-vs-buy |
| Busca automática do extrato do VR/VA | Investigar agregador ou parceria depois | build-vs-buy; market-trends |
| Migração dos dados atuais de renda e receitas | Não acontece; são descartados | constraint-register C-D1 |

## Ordem de entrega

| Fatia | Conteúdo | Destino ao ficar pronta | Origem |
|-------|----------|-------------------------|--------|
| 1 | Núcleo: rendimentos e patrimônio, entradas só no perfil, Divisão com a renda do perfil, de quem é cada gasto, saldo acumulado, painel geral | Homologação | Q2; intent-statement |
| 2 | Cartão compartilhado, fatura, pagamento e repasse | Homologação | Q3 |
| 3 | Investimentos | Homologação | intent-statement |
| 4 | VR/VA e textos legais atualizados | Homologação, e então tudo junto para a produção | intent-statement; constraint-register C-O3 |

Nada fica para depois da produção (Q4).

## Critérios de sucesso por capacidade

| Capacidade | Critério verificável | Origem |
|------------|----------------------|--------|
| Rendimentos | A pessoa configura os rendimentos uma vez; os meses seguintes repetem o valor padrão sem novo lançamento; um ajuste num mês muda só aquele mês | intent-statement; Q1 |
| Divisão | Num organizador compartilhado, a Divisão do mês usa a renda do perfil de cada membro, incluindo o ajuste daquele mês | Q1 |
| Saldo | O saldo de cada mês fecha exatamente como anterior + entradas − parte da pessoa nas saídas − aplicações, em centavos | intent-statement |
| Painel geral | Mostra, numa única tela, de qual organizador e de qual categoria vem cada gasto | intent-statement |
| De quem é cada gasto | Um gasto "só da outra pessoa" desconta 100% do saldo dela e 0 de quem lançou | intent-statement |
| Cartão compartilhado | A pessoa convidada vê o total da fatura, os gastos do organizador e os dela em detalhe, e nunca uma compra do Pessoal do dono em detalhe | intent-statement |
| Fatura | A fatura mostra a situação correta (paga, paga em parte, em aberto) e quanto falta repassar; pagamento e repasse não mudam o saldo | intent-statement |
| Investimentos | Aplicar tira do saldo disponível, resgatar devolve; patrimônio total = saldo disponível + caixinhas | intent-statement |
| VR/VA | Os gastos de VR/VA não mudam o saldo nem a Divisão; a pessoa vê onde e com que frequência gastou o benefício no mês | intent-statement |

## Mapa de valor

Pessoa configura rendimentos e patrimônio → lança saídas em qualquer organizador (dividida, só sua ou só da outra pessoa) → a cota de cada um desconta do saldo pessoal → o saldo passa para o mês seguinte (menos as aplicações) → o painel geral mostra para onde o dinheiro foi → o casal acerta a fatura do cartão compartilhado sem contagem dupla (intent-statement).

## Restrições e riscos que pesam no escopo

- Tudo é obrigatório para a produção, que só sai com a fatia 4; é escopo grande para uma frente (raid-log R4). A resposta é entregar cada fatia em homologação assim que fica pronta (constraint-register C-O3).
- O isolamento dos dados da pessoa e o acesso ao cartão compartilhado são os pontos de maior risco (feasibility-assessment; raid-log R1, R7).

## Assumptions & Open Questions

None.
