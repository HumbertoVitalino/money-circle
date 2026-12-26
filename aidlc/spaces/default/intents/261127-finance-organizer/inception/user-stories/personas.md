# Personas — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `inception/requirements-analysis/requirements.md`, `ideation/intent-capture/intent-statement.md`, `ideation/intent-capture/stakeholder-map.md` e a resposta Q1 de `user-stories-questions.md` (três personas).

## P1 — Carla, que organiza sozinha

| Campo | Descrição |
|---|---|
| Papel | Pessoa que controla o próprio dinheiro no espaço pessoal |
| Objetivos | Saber quanto entrou e quanto saiu no mês; anotar gastos na hora, sem planilha; acompanhar parcelas do cartão e contas fixas |
| Dores | A planilha dá trabalho e ela esquece de atualizar; não lembra quanto já comprometeu em parcelas |
| Contexto | Usa o celular na rua, logo depois de pagar; abre o resumo do mês no fim de semana |
| Familiaridade com tecnologia | Média |
| Frequência | Várias vezes por dia para registrar; semanal para consultar |

## P2 — Rafa e Ana, o casal que divide a casa

| Campo | Descrição |
|---|---|
| Papel | Dois membros do organizador "Casa"; Rafa é o dono, Ana foi convidada |
| Objetivos | Dividir as despesas da casa de forma justa, proporcional à renda de cada um; ver quanto cada um deve pagar no mês; manter os gastos individuais fora da divisão |
| Dores | Dividir meio a meio parece injusto quando as rendas são diferentes; fazer a conta na planilha todo mês é chato e gera discussão; não querem necessariamente expor o valor do salário |
| Contexto | Vão morar juntos em breve; registram pelo celular; Ana pode não usar conta Google |
| Familiaridade com tecnologia | Rafa alta; Ana média |
| Frequência | Diária para registrar; mensal para fechar a divisão |

Esta é a persona de referência do produto. A métrica de sucesso é o casal fechar as despesas da casa com a divisão por 2 meses seguidos (`requirements.md`).

## P3 — Grupo da viagem

| Campo | Descrição |
|---|---|
| Papel | De 3 a 5 amigos num organizador temporário (ex.: "Viagem") |
| Objetivos | Registrar quem gastou o quê durante a viagem; ver o total por categoria |
| Dores | Gastos espalhados em conversas e anotações; alguém precisa juntar tudo no fim |
| Contexto | Uso intenso por poucas semanas, depois o organizador fica parado; os membros entram por convite e alguns nunca usaram o produto |
| Familiaridade com tecnologia | Variada |
| Frequência | Várias vezes por dia durante a viagem; quase nunca depois |

Observação: o acerto "quem deve quanto a quem" está fora do MVP (`requirements.md`, Fora do escopo). O grupo usa o produto para registrar e somar, não para fechar contas entre si.

## Relação e prioridade

1. **P2 — Casal** (principal): é o caso que motivou a divisão por renda e a métrica de 2 meses.
2. **P1 — Quem organiza sozinha:** é a base de tudo, porque todo usuário começa no espaço pessoal, e ela é a primeira entrega.
3. **P3 — Grupo da viagem:** valida os organizadores com mais de 2 membros e a entrada por convite de quem é novo.

Uma mesma pessoa costuma ser P1 no espaço pessoal e P2 ou P3 num organizador compartilhado.
