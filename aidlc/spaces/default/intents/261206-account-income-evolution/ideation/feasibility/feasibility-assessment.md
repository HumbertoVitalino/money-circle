# Avaliação de Viabilidade

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/market-research/competitive-analysis.md`, `ideation/market-research/market-trends.md`, `ideation/market-research/build-vs-buy.md`, `feasibility-questions.md` (Q1 a Q5).

## Conclusão

**Viável**, sem nenhuma peça tecnológica nova. Tudo o que a frente pede (rendimentos e patrimônio no perfil, saldo acumulado, painel geral, investimentos, VR/VA, cartão compartilhado, gastos de outro membro, pagamento da fatura) é lançado à mão e cabe no sistema que já existe (build-vs-buy; market-trends). Os riscos são de modelo de dados e de privacidade, não de tecnologia.

## Viabilidade por capacidade

| Capacidade (intent-statement) | Viabilidade | Observação |
|-------------------------------|-------------|------------|
| Rendimentos e patrimônio no perfil | Alta | Dado novo da pessoa; substitui a renda por organizador, que é descartada (Q1) |
| Toda entrada no perfil; organizadores só com saídas | Média | Remove o conceito de receita e de saldo do organizador; toca telas e cálculos já entregues |
| Saídas descontando a cota da pessoa | Média | Reaproveita a Divisão existente; o cálculo passa a atravessar todos os organizadores da pessoa |
| Saldo acumulado mês a mês | Média | Depende de toda a história da pessoa; alterar um mês passado afeta os seguintes |
| Painel geral | Alta | Leitura agregada dos organizadores da pessoa |
| Investimentos (caixinhas à mão) | Alta | Movimentos que tiram e devolvem dinheiro do saldo |
| VR/VA (à mão) | Alta | Saldos separados, fora do saldo e da Divisão; sem integração (build-vs-buy) |
| De quem é cada gasto | Alta | Amplia a marcação atual "dividida / individual" para indicar a outra pessoa |
| Cartão compartilhado por convite | Média | Primeira vez que um dado é visto fora dos organizadores de que a pessoa participa |
| Pagamento da fatura e repasse | Média | Não pode descontar o saldo de novo; exige regra clara para evitar contagem dupla |

## Riscos técnicos principais

1. **Isolamento de dados da pessoa.** A regra do projeto isola os dados por organizador, em toda tabela. Rendimentos, patrimônio, saldo e investimentos são da pessoa. Há dois caminhos, a decidir no design de domínio:
   - guardar esses dados no organizador Pessoal, que já é único por pessoa (mantém a regra ao pé da letra);
   - isolar por dono e estender a regra para dizer isso.
2. **Cartão compartilhado.** A pessoa convidada passa a ver um dado (a fatura) fora dos organizadores de que participa, com as compras do Pessoal do dono só somadas. É o ponto de maior risco de vazamento e pede testes de acesso específicos.
3. **Contagem dupla.** Compras no cartão descontam a cota no mês da fatura; pagamento e repasse não podem descontar de novo (intent-statement).
4. **Saldo acumulado.** Uma mudança num mês antigo muda todos os meses seguintes; o cálculo precisa ser exato em centavos.

## Viabilidade de operação

- Continua nos planos gratuitos de Supabase, Vercel e Brevo (Q3). Os limites dos planos gratuitos são uma restrição a acompanhar, não um bloqueio conhecido.
- Cada entrega vai para homologação assim que fica pronta; a produção recebe tudo junto no fim, depois do VR/VA (Q5).
- As mudanças de banco rodam sozinhas no merge, nos dois ambientes, e precisam funcionar sobre os dados existentes (`aidlc/spaces/default/knowledge/aidlc-shared/operacao-e-entrega.md`). Como os dados atuais de renda e receitas são descartados (Q1), a migração apaga em vez de converter.
- A política de privacidade é atualizada nesta frente; ao publicar, toda conta, inclusive a conta de teste de homologação, aceita de novo (Q2; operacao-e-entrega).

## Prazo e orçamento

- Sem prazo fixo (Q4) e sem orçamento (Q3).

## Assumptions & Open Questions

- [assumption] Os limites dos planos gratuitos atendem ao uso pessoal e de pessoas próximas previsto (competitive-analysis; build-vs-buy); não foram medidos.
