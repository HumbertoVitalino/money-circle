# Tendências de Mercado

Base: `ideation/intent-capture/intent-statement.md` e `market-research-questions.md` (Q1 a Q6).

## Benefícios VR/VA

- **Mudança regulatória em curso.** Desde 7/11/2026, o VA e o VR do PAT devem ser aceitos em qualquer maquininha habilitada (Decreto nº 12.712/2025), com Alelo, Ticket, VR, Pluxee, Flash e Swile entre as marcas. Fontes: [Forbes](https://forbes.com.br/carreira/2026/11/va-e-vr-devem-ser-aceitos-em-qualquer-maquininha-a-partir-de-sabado/), [Mix Vale](https://www.mixvale.com.br/2026/11/02/alelo-ticket-vr-beneficios-e-pluxee-entram-na-interoperabilidade-do/).
- **Incerteza jurídica.** Uma liminar suspendeu parte das exigências do decreto, inclusive a migração obrigatória para o arranjo aberto. Fonte: [Exame](https://exame.com/brasil/meu-vr-ainda-passa-em-qualquer-maquininha-o-que-vale-apos-a-liminar/).
- **Concentração e novos entrantes.** As quatro maiores operadoras (Alelo, VR, Ticket, Pluxee) concentram cerca de 80% da receita de um setor que movimenta mais de R$ 150 bilhões por ano. Bancos e fintechs (C6, BTG, Caju, Flash) estão entrando no mercado. Fontes: [InvestNews](https://investnews.com.br/negocios/beneficios-novas-regras/), [Mercado & Consumo](https://mercadoeconsumo.com.br/06/09/2026/economia/novos-bancos-avancam-em-cartoes-de-beneficios-e-esquentam-mercado-de-r-150-bi/).
- **Acesso aos dados.** Não foi encontrada API pública de saldo ou extrato para aplicativos de terceiros. O saldo e o extrato ficam no aplicativo de cada operadora. Fontes: [Pagar.me — voucher](https://docs.pagar.me/reference/voucher-1), [Bempaggo — voucher](https://bempaggo-docs.readme.io/reference/voucher-integration), [Benway — Pluxee](https://benway.com.br/blog/sodexo-pluxee-beneficios-e-bom-review-2026).
- **Hipótese:** a abertura do arranjo pode, no futuro, facilitar o acesso a esses dados, mas nenhuma fonte afirma isso.

## Open Finance

- Agregadores como Pluggy e Belvo dão acesso, via Open Finance, aos dados financeiros dos usuários. Fonte: [CB Insights — Pluggy](https://www.cbinsights.com/company/pluggy/).
- Não foi possível confirmar se eles têm conexão com as operadoras de VR/VA.
- Para o produto, o Open Finance é o caminho essencial no futuro para entradas, patrimônio e investimentos, mas exige investimento e fica fora desta frente (Q5, Q6).

## Como os produtos tratam benefícios

- Um projeto de finanças de código aberto trata as operadoras de benefício como contas cujo saldo fica fora do saldo total, o mesmo princípio escolhido para o produto (VR/VA não conta como dinheiro). Fonte: [fin-my, issue #272](https://github.com/RafaelKC/fin-my/issues/272).

## Implicações para esta frente

- O VR/VA entra com lançamento manual e não depende de nenhuma integração (Q4).
- A regulação dos benefícios deve ser acompanhada; uma abertura de dados pode trazer a atualização automática no futuro.

## Assumptions & Open Questions

- [assumption] Que a abertura do arranjo de benefícios leve a acesso de terceiros ao extrato é uma hipótese, não afirmada pelas fontes.
