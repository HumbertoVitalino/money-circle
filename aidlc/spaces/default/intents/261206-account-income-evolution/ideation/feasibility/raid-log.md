# Registro RAID (Riscos, Suposições, Problemas, Dependências)

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/market-research/market-trends.md`, `ideation/market-research/build-vs-buy.md`, `feasibility-assessment.md`, `constraint-register.md`, `feasibility-questions.md`.

## Riscos

| ID | Risco | Probabilidade | Impacto | Resposta |
|----|-------|---------------|---------|----------|
| R1 | Vazamento de dados no cartão compartilhado: a pessoa convidada ver compras do Pessoal do dono em detalhe | Média | Alto | Regra de visibilidade explícita (C-R4) e testes de acesso específicos |
| R2 | Contagem dupla: pagamento da fatura ou repasse descontando o saldo além das compras | Média | Alto | Regra única: só as compras descontam; pagamento e repasse só mudam a situação da fatura |
| R3 | Saldo acumulado errado depois de alterar um mês antigo | Média | Alto | Recalcular os meses seguintes; testes com exemplos em centavos |
| R4 | Escopo grande para uma frente só (cerca de dez capacidades) atrasar a produção, que depende do VR/VA | Média | Médio | Entregas em fatias para homologação (C-O3); a definição de escopo pode cortar ou adiar |
| R5 | Limites dos planos gratuitos atingidos | Baixa | Médio | Acompanhar o uso; orçamento zero (C-O4) |
| R6 | Mudança regulatória do VR/VA alterar o funcionamento dos benefícios | Baixa | Baixo | Lançamento à mão independe da regulação (market-trends) |
| R7 | A regra de isolamento por organizador não cobrir dados da pessoa | Alta | Médio | Decidir no design de domínio entre guardar no Pessoal ou isolar por dono (feasibility-assessment) |

## Suposições

| ID | Suposição | Origem |
|----|-----------|--------|
| A1 | Os planos gratuitos atendem ao uso pessoal e de pessoas próximas | feasibility-assessment |
| A2 | Ninguém depende dos dados de renda e receitas de homologação | Q1 |

## Problemas (em aberto, para as próximas etapas)

| ID | Problema | Onde resolver |
|----|----------|---------------|
| I1 | Rendimentos fixos ou variáveis por mês, e qual renda a Divisão usa num mês em que ela mudou | Definição de escopo / requisitos |
| I2 | Casos de borda: pessoa sem rendimentos informados, saldo negativo, convidado ainda sem conta, fim do compartilhamento do cartão | Requisitos |
| I3 | Critérios de sucesso para investimentos, VR/VA, cartão, gastos de outro membro e pagamento da fatura | Definição de escopo / requisitos |
| I4 | Posição do cartão, dos gastos de outro membro e do pagamento da fatura na ordem de entrega | Definição de escopo |

## Dependências

| ID | Dependência | Detalhe |
|----|-------------|---------|
| D1 | Revisão dos textos legais | A política de privacidade precisa estar pronta antes da produção (C-R2) |
| D2 | Ordem de entrega | Investimentos e VR/VA dependem do núcleo (perfil, saldo, painel) (intent-statement) |
| D3 | Produção depende do VR/VA | A produção só sai com o VR/VA (C-O3) |

## Assumptions & Open Questions

- [assumption] A1 e A2 acima não foram verificados com medições ou com outras pessoas.
