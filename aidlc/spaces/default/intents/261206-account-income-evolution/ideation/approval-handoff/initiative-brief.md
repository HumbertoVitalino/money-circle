# Resumo da Iniciativa — Dinheiro no nível da pessoa

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/intent-capture/stakeholder-map.md`, `ideation/market-research/competitive-analysis.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md`, `ideation/feasibility/raid-log.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`, `ideation/rough-mockups/wireframes.md`, `approval-handoff-questions.md` (Q1 a Q4).

## Recomendação

**Seguir (go)** para a Concepção com as quatro fatias do escopo (Q1).

## Intenção e problema

A renda e o patrimônio são da pessoa, mas hoje são informados dentro de cada organizador: o mesmo salário é digitado várias vezes, e a pessoa não tem uma visão única do próprio dinheiro somando todos os organizadores (intent-statement). A frente leva rendimentos, patrimônio, saldo, investimentos e VR/VA para o nível da pessoa, com um painel geral, e mantém a divisão proporcional à renda no casal.

Métricas de sucesso (intent-statement):

- A pessoa informa os rendimentos uma única vez, no perfil, e eles valem para todos os organizadores e para a Divisão.
- O saldo de cada mês fecha exatamente como "saldo anterior + entradas − parte da pessoa nas saídas − aplicações", em centavos.
- O painel geral mostra, numa única tela, de qual organizador e de qual categoria vem cada gasto.

## Validação de mercado

- A referência atual é uma planilha de Excel; nenhum aplicativo concorrente foi usado (competitive-analysis).
- Diferencial: a divisão proporcional à renda no casal junto com a visão pessoal consolidada; o VR/VA é complemento. Que nenhum concorrente combine essas funções é uma hipótese, tirada das descrições públicas, sem teste dos produtos (competitive-analysis).
- Momento de validar o MVP: uso por você agora, depois por pessoas próximas, sem investimento (build-vs-buy).

## Viabilidade e riscos

Viável sem tecnologia nova; tudo é lançado à mão, sem integrações (feasibility-assessment; constraint-register C-T4).

| Risco | Resposta | Origem |
|-------|----------|--------|
| Vazamento no cartão compartilhado (compras do Pessoal do dono em detalhe) | Regra de visibilidade explícita e testes de acesso específicos | raid-log R1; constraint-register C-R4 |
| Contagem dupla de pagamento e repasse | Só as compras descontam; pagamento e repasse só mudam a situação da fatura | raid-log R2 |
| Saldo acumulado errado depois de mudar um mês antigo | Recalcular os meses seguintes; testes com exemplos em centavos | raid-log R3 |
| Isolamento por organizador não cobre os dados da pessoa | Decidir no design de domínio: guardar no Pessoal ou isolar por dono | raid-log R7; feasibility-assessment |
| Escopo grande atrasar a produção | Fatias para homologação, uma de cada vez | raid-log R4 |

Você aceitou essas respostas como estão; elas seguem para os requisitos (Q2).

Restrições que pesam: orçamento zero nos planos gratuitos, sem prazo fixo, dados em São Paulo, RLS em toda tabela, dinheiro em centavos ou decimal exato, e as rendas e receitas de homologação descartadas (constraint-register C-O4, C-O5, C-R1, C-T3, C-T2, C-D1).

## Limite do escopo

| Fatia | Conteúdo | Itens do backlog |
|-------|----------|------------------|
| 1 | Núcleo: rendimentos e patrimônio no perfil, entradas só no perfil, Divisão com a renda do perfil, de quem é cada gasto (com confirmação do gasto lançado para a outra pessoa), saldo acumulado, painel geral | IB-01 a IB-06 |
| 2 | Cartão compartilhado, fatura, pagamento e repasse | IB-07, IB-08 |
| 3 | Investimentos em caixinhas | IB-09 |
| 4 | VR/VA e textos legais atualizados; depois, tudo junto para a produção | IB-10, IB-11 |

Fora do escopo: correções pontuais da homologação e o login com Google, recorrentes com quantidade de meses (frente de correções), juros do cartão, Open Finance e busca automática do extrato do VR/VA (scope-document).

Uma regra nova surgiu nos esboços: o gasto lançado "Só de [nome]" precisa da confirmação da outra pessoa e não desconta de ninguém até lá (rough-mockups Q4, Q10). Ela entra na fatia 1.

## Visão das telas

O painel geral passa a ser a primeira tela, com o saldo do mês no topo, os gastos por organizador e por categoria, e blocos de cartões, investimentos e VR/VA. Os rendimentos ficam no Perfil, com um passo de boas-vindas na primeira vez (wireframes T1 a T11; user-flow F1 a F9).

Os sete pontos em aberto da revisão dos esboços (valores de exemplo, tela de quem lançou um gasto recusado, prazo da confirmação, convite do cartão, Divisão em espera, ordem entre termos e boas-vindas, gasto pendente na Divisão e na fatura) ficam para os Requisitos e os Esboços Refinados (Q3).

## Plano de time e de entrega

- Projeto solo: você decide; quem testa em homologação opina (stakeholder-map). A Formação do Time foi pulada.
- Cada fatia passa pelo fluxo branch curta → `develop` (homologação) → `main` (produção), sempre por pull request com CI (constraint-register C-O2).
- Uma fatia só começa depois que você e quem testa usarem a anterior em homologação (Q4).
- A produção recebe as quatro fatias juntas, depois do VR/VA e da nova política de privacidade aceita por todas as contas (constraint-register C-O3, C-R2).

## Próximo passo

Concepção, começando pela Engenharia Reversa do código da primeira entrega, já que a frente muda telas e cálculos existentes (feasibility-assessment).

## Assumptions & Open Questions

- [assumption] Os planos gratuitos atendem ao uso pessoal e de pessoas próximas; não foi medido (raid-log A1).
- [assumption] Que nenhum concorrente combine as funções do diferencial é uma leitura das fontes, não um teste dos produtos (competitive-analysis).
