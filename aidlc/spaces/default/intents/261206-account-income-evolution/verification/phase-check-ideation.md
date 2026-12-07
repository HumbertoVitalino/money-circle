# Verificação de Fase — Ideação para Concepção

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/rough-mockups/wireframes.md`.

## Intenção → Escopo → Backlog

| Capacidade (intent-statement) | No escopo (scope-document) | No backlog (intent-backlog) | Viabilidade (feasibility-assessment) |
|-------------------------------|----------------------------|-----------------------------|--------------------------------------|
| Rendimentos e patrimônio no perfil | Sim | IB-01 | Alta |
| Toda entrada no perfil | Sim | IB-02 | Média |
| Saídas descontam do dinheiro da pessoa (Divisão com a renda do perfil) | Sim | IB-03 | Média |
| De quem é cada gasto | Sim | IB-04 | Alta |
| Saldo acumulado | Sim | IB-05 | Média |
| Painel geral | Sim | IB-06 | Alta |
| Cartão compartilhado | Sim | IB-07 | Média |
| Pagamento da fatura e repasse | Sim | IB-08 | Média |
| Investimentos | Sim | IB-09 | Alta |
| VR/VA | Sim | IB-10 | Alta |
| Textos legais (restrição C-R2) | Sim | IB-11 | Coberto em "Viabilidade de operação" |

Cobertura: 11 de 11 itens do backlog vêm da intenção ou de uma restrição registrada, e todos têm avaliação de viabilidade (100%).

## Avisos

- A confirmação do gasto lançado "Só de [nome]" (rough-mockups Q4, Q10) surgiu depois da avaliação de viabilidade. Ela amplia o IB-04 e não tem avaliação própria; o risco parece baixo, porque só acrescenta um estado ao lançamento, mas a Análise de Requisitos deve confirmar.
- Os sete pontos em aberto da revisão dos esboços foram aceitos como risco e seguem para os Requisitos e os Esboços Refinados (approval-handoff Q3).
- O isolamento dos dados da pessoa (raid-log R7) segue sem decisão até o design de domínio.

## Consistência

- Nenhuma contradição entre intenção, escopo e backlog. A ordem de entrega da intenção (núcleo, investimentos, VR/VA) foi refinada no escopo para colocar o cartão e a fatura logo depois do núcleo (scope-definition Q2, Q3); o backlog segue a ordem refinada.
- As métricas de sucesso da intenção aparecem como critérios verificáveis no scope-document.

## Aprovação humana

- [ ] Conferido por você na aprovação desta etapa.
