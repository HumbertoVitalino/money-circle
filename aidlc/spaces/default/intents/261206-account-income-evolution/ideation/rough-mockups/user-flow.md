# Fluxos de Uso — Dinheiro no nível da pessoa

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md` (mapa de valor e ordem das fatias), `ideation/scope-definition/intent-backlog.md`, `wireframes.md` (telas T1 a T11), `rough-mockups-questions.md` (Q1 a Q10).

Personas: **Pessoa** (qualquer pessoa usuária, inclusive só com o Pessoal) e **Casal** (dois membros de um organizador compartilhado que dividem pela renda), como no intent-statement.

## Caminho principal (mapa de valor)

```
[Entrar] --> [Boas-vindas] --> [Rendimentos e patrimonio]
                                        |
                                        v
                               [Painel geral do mes]
                                        |
            +---------------------------+--------------------------+
            |                           |                          |
            v                           v                          v
   [Organizador: lancar]      [Cartoes: fatura,          [Caixinhas / VR/VA]
   Dividida / So minha /       pagamento, repasse]
   So de [nome]
            |
            v
   [Cota de cada um desconta do saldo]
            |
            v
   [Saldo passa para o mes seguinte, menos aplicacoes]
```

Texto alternativo: a pessoa entra, configura os rendimentos e o patrimônio na primeira vez e chega ao painel geral do mês. Dali ela lança gastos nos organizadores (dividida, só dela ou só da outra pessoa), cuida das faturas dos cartões e das caixinhas e do VR/VA. A parte de cada um nas saídas desconta do saldo pessoal, que passa para o mês seguinte menos o que foi aplicado (scope-document, mapa de valor).

---

## F1. Primeiro acesso depois da mudança

```
Flow: Primeiro acesso
Persona: Pessoa (nova ou vinda da primeira entrega)
Trigger: Entrar pela primeira vez depois da mudança
Steps:
  1. Entrar -> confirma o acesso -> Boas-vindas (T2)
  2. Boas-vindas -> toca "Configurar rendimentos" -> Rendimentos e patrimonio (T3)
  3. T3 -> adiciona as fontes (ex.: salario dia 5 e dia 20) e o patrimonio inicial -> salva
  4. Sistema -> volta ao Painel geral (T1) com o saldo do mes calculado
Success outcome: O painel mostra o saldo do mes a partir do patrimonio informado
Error paths:
  - Toca "Fazer depois" -> Painel com "Configure seus rendimentos" -> [Configurar] leva a T3
  - Falha ao salvar -> aviso com os campos mantidos -> [Tentar de novo]
  - Organizador compartilhado sem rendimentos de um membro -> a Divisao espera e diz quem falta
```

Origem: Q2; intent-backlog IB-01, IB-03; scope-definition Q6. As rendas e receitas antigas não são migradas (scope-document, "Dados atuais").

## F2. Ajustar o rendimento de um mês

```
Flow: Ajuste do mes
Persona: Pessoa
Trigger: Recebeu um valor diferente no mes (13o, hora extra, freela)
Steps:
  1. Painel geral (T1) -> toca "Ver entradas do mes" -> Entradas do mes (T4)
  2. T4 -> muda o valor "neste mes" ou adiciona "Entrada so deste mes" -> salva
  3. Sistema -> recalcula o saldo do mes e a Divisao daquele mes
Success outcome: So o mes aberto muda; os seguintes continuam no valor padrao
Error paths:
  - Sem fontes configuradas -> T4 leva a T3
  - Divisao do mes ja vista pelo outro membro -> aviso "A Divisao de dezembro sera recalculada"
```

Origem: Q3; scope-definition Q1.

## F3. Lançar um gasto num organizador compartilhado

```
Flow: Lancar gasto compartilhado
Persona: Casal (quem lanca)
Trigger: Fez uma compra que entra no organizador do casal
Steps:
  1. Painel (T1) -> toca o organizador -> Organizador (T5)
  2. T5 -> toca [+] -> Lancar gasto (T6), com Dividida ja marcada
  3. T6 -> preenche valor, descricao, categoria e escolhe de quem e -> Lancar
  4a. Dividida -> a cota de cada um pela Divisao desconta do saldo de cada um
  4b. So minha -> 100% desconta do saldo de quem lancou
  4c. So de [nome] -> fica "aguardando confirmacao"; nao desconta de ninguem; a outra pessoa ve a pendencia no painel (F4)
Success outcome: O gasto aparece na lista com de quem e; o painel atualiza a minha parte nas saidas
Error paths:
  - Valor vazio ou zero -> mensagem abaixo do campo
  - Falha ao salvar -> aviso com os campos mantidos -> [Tentar de novo]
```

Origem: Q4, Q9, Q10; intent-statement ("Saídas descontam do dinheiro da pessoa"); intent-backlog IB-04.

## F4. Confirmar ou recusar um gasto lançado para mim

```
Flow: Confirmar gasto
Persona: Casal (a outra pessoa)
Trigger: Alguem lancou um gasto "So de [meu nome]"
Steps:
  1. Painel (T1) -> ve "2 gastos esperam sua confirmacao" -> [Ver] -> Gastos para confirmar (T7)
  2a. T7 -> Confirmar -> o gasto desconta 100% do meu saldo
  2b. T7 -> Recusar -> confirma a recusa -> quem lancou e avisado
  3. (apos recusa) Quem lancou abre o lancamento -> escolhe So minha, Dividida ou apagar
Success outcome: A pendencia some; o saldo de quem ficou com o gasto atualiza
Error paths:
  - Falha ao confirmar -> o item continua na lista com [Tentar de novo]
  - Gasto parcelado -> a decisao vale para todas as parcelas
```

Origem: Q4, Q10. Regra nova desta etapa: não estava no intent-statement nem no scope-document, e a Análise de Requisitos precisa carregá-la.

## F5. Virada do mês

```
Flow: Saldo passa para o mes seguinte
Persona: Pessoa
Trigger: Comeca um mes novo
Steps:
  1. Painel (T1) -> avanca o mes no seletor
  2. Sistema -> saldo anterior = "passa para" do mes que terminou
Success outcome: O saldo fecha exatamente como anterior + entradas - minha parte nas saidas - aplicacoes, em centavos
Error paths:
  - Saldo negativo -> aparece em destaque com o texto "negativo"; nada e bloqueado
```

Origem: intent-statement ("Saldo acumulado mês a mês"); scope-document, critério de Saldo; scope-definition Q5.

## F6. Compartilhar um cartão

```
Flow: Convite de cartao
Persona: Casal (dono do cartao e pessoa convidada)
Trigger: O dono quer que a outra pessoa acompanhe o cartao
Steps:
  1. Dono: Painel -> Cartoes (T8) -> abre o cartao -> Compartilhar -> escolhe a pessoa
  2. Convidada: Painel -> Cartoes (T8) -> ve o convite -> Aceitar
  3. Sistema -> o cartao aparece no painel das duas pessoas
Success outcome: A convidada ve o total da fatura, as compras do organizador e as dela em detalhe
Error paths:
  - Convite recusado -> o dono ve "Ana recusou o convite"
  - Convite vencido -> "Convite expirado" sem acoes; o dono pode convidar de novo
```

Origem: intent-statement ("Cartão compartilhado"); intent-backlog IB-07; Q6.

## F7. Pagar a fatura e receber o repasse

```
Flow: Fatura, pagamento e repasse
Persona: Casal (dono do cartao)
Trigger: Chegou a fatura do mes
Steps:
  1. Painel -> bloco Cartoes -> Fatura do mes (T9)
  2. T9 -> Registrar repasse -> valor que a outra pessoa passou -> salva
  3. T9 -> Registrar pagamento -> valor pago (pode ser menor que a fatura) -> salva
  4. Sistema -> atualiza a situacao (paga, paga em parte, em aberto) e quanto falta repassar
Success outcome: A fatura mostra a situacao certa; o saldo nao muda com pagamento nem repasse
Error paths:
  - Pagamento maior que a fatura -> aviso, e a pessoa pode seguir
  - Falha ao salvar -> aviso com os campos mantidos
```

Origem: intent-statement ("Pagamento da fatura e repasse"); intent-backlog IB-08.

## F8. Aplicar e resgatar numa caixinha

```
Flow: Investimentos
Persona: Pessoa
Trigger: Quer separar parte do saldo
Steps:
  1. Painel -> bloco Investimentos -> Caixinhas (T10)
  2. T10 -> Aplicar em uma caixinha -> valor -> salva -> sai do saldo disponivel
  3. T10 -> Resgatar -> valor -> salva -> volta para o saldo disponivel
  4. T10 -> Atualizar -> valor atual da caixinha -> muda o patrimonio, nao o saldo
Success outcome: Patrimonio total = saldo disponivel + caixinhas
Error paths:
  - Aplicar mais que o saldo -> permitido; o saldo negativo aparece em destaque
  - Resgatar mais que a caixinha -> mensagem "A caixinha tem R$ 2.000,00"
```

Origem: intent-statement ("Investimentos"); intent-backlog IB-09; scope-document, critério de Investimentos.

## F9. Lançar um gasto de VR/VA

```
Flow: VR/VA
Persona: Pessoa
Trigger: Usou o vale-refeicao ou o vale-alimentacao
Steps:
  1. Painel -> bloco VR/VA -> Beneficios (T11)
  2. T11 -> Lancar no VR ou no VA -> valor, local, data -> salva
  3. Sistema -> desconta do saldo do beneficio e atualiza "Onde gastei" e "Com que frequencia"
Success outcome: O saldo pessoal e a Divisao nao mudam
Error paths:
  - Saldo do beneficio diferente do extrato -> [Atualizar saldos] corrige a mao
```

Origem: intent-statement ("VR/VA"); intent-backlog IB-10.

## Ordem das fatias

Os fluxos seguem a ordem do scope-document: fatia 1 (F1 a F5), fatia 2 (F6 e F7), fatia 3 (F8) e fatia 4 (F9 e os textos legais da IB-11).

## Assumptions & Open Questions

None.
