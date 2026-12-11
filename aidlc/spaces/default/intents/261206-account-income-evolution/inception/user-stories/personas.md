# Personas — Dinheiro no nível da pessoa

**Entradas:**
- `inception/requirements-analysis/requirements.md` (análise da intenção e métricas de sucesso);
- `codekb/money-circle/business-overview.md` (quem usa o produto hoje);
- as personas da primeira entrega (intenção 261127-finance-organizer), mantidas pelos mesmos nomes para que quem testa em homologação as reconheça;
- a resposta Q1 de `user-stories-questions.md`: duas personas, e no cartão a mesma pessoa aparece como dona ou como convidada.

## P1 — Carla, que organiza sozinha

| Campo | Descrição |
|---|---|
| Papel | Pessoa que usa só o organizador Pessoal |
| Objetivos | Informar o salário uma vez e saber, todo mês, quanto sobrou; ver o saldo acumulado desde que começou; separar o que guardou nas caixinhas; saber onde gastou o VR |
| Dores | Hoje o organizador mostra "entradas menos gastos" do mês, mas não diz quanto ela tem de fato; ela não sabe quanto o VR ainda tem nem onde foi gasto |
| Contexto | Registra gastos pelo celular, logo depois de pagar; abre o painel no fim de semana; é a mesma pessoa que, um dia, pode dividir um organizador |
| Familiaridade com tecnologia | Média |
| Frequência | Várias vezes por dia para registrar; semanal para consultar o saldo |

O que muda para ela nesta frente: rendimentos e patrimônio no Perfil, o saldo acumulado, o painel geral como primeira tela, as caixinhas e o VR/VA.

## P2 — Rafa e Ana, o casal que divide a casa

| Campo | Descrição |
|---|---|
| Papel | Dois membros do organizador compartilhado "Casa"; cada um também tem o seu Pessoal. No cartão compartilhado, Rafa é o dono e Ana é a pessoa convidada (o contrário também acontece) |
| Objetivos | Informar a renda uma vez e ver a Divisão da casa usar esse valor; dizer de quem é cada gasto (da casa, só meu, só da outra pessoa) sem discussão; ver num lugar só quanto cada um gastou em todos os organizadores; acertar a fatura do cartão que os dois usam |
| Dores | Hoje cada um digita o salário de novo em cada organizador; quando um paga algo que é só do outro, não há como registrar isso; o cartão de Rafa paga coisas dos dois e ninguém sabe quanto Ana deve passar para ele; Ana não quer que Rafa veja as compras do Pessoal dela, e vice-versa |
| Contexto | Rafa costuma pagar mais coisas e lança mais; Ana confirma pelo celular quando é avisada no painel; cada um escolheu se o outro vê a renda em valor ou só a proporção |
| Familiaridade com tecnologia | Rafa alta; Ana média |
| Frequência | Diária para registrar; mensal para fechar a Divisão e a fatura |

Esta é a persona de referência do produto: a divisão proporcional à renda no casal é o diferencial (`requirements.md`, Análise da intenção).

Quando uma regra depende de haver três ou mais membros num organizador (por exemplo, escolher qual pessoa em "Só de [nome]"), as histórias usam um terceiro membro, Caio, só como contexto. Ele não é uma persona.

## Relação e prioridade

1. **P2 — Rafa e Ana** (principal): a fatia fina, a Divisão pela renda do perfil, a confirmação de "Só de [nome]" e o cartão compartilhado existem por causa deles.
2. **P1 — Carla:** o saldo acumulado, o painel, as caixinhas e o VR/VA valem para toda pessoa, inclusive quem usa sozinha.

Toda pessoa é P1 no próprio Pessoal. Rafa e Ana também são P1 quando olham o próprio saldo, que soma a parte deles em todos os organizadores.
