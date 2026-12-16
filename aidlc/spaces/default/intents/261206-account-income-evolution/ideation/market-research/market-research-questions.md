# Pesquisa de Mercado — Perguntas

Entrada: `aidlc/spaces/default/intents/261206-account-income-evolution/ideation/intent-capture/intent-statement.md`.

## Pesquisa feita antes das perguntas (2026-12-06)

- Não foi encontrada nenhuma API pública de saldo ou extrato para aplicativos de terceiros nas operadoras de VR/VA (Alelo, Pluxee, Ticket, VR, Caju, Flash). A documentação pública encontrada é de cobrança com voucher por adquirentes (Pagar.me, Bempaggo), não de leitura de extrato. Fontes: https://docs.pagar.me/reference/voucher-1, https://bempaggo-docs.readme.io/reference/voucher-integration
- O saldo e o extrato ficam no aplicativo de cada operadora (por exemplo, o app da Pluxee). Fonte: https://benway.com.br/blog/sodexo-pluxee-beneficios-e-bom-review-2026
- Não foi possível confirmar se agregadores de Open Finance (Pluggy, Belvo) têm conectores para essas operadoras; é preciso consultar o catálogo deles ou o time comercial. Fonte: https://www.cbinsights.com/company/pluggy/
- O mercado está em mudança regulatória: desde 7/11/2026 o VA/VR do PAT deve valer em qualquer maquininha habilitada (Decreto nº 12.712/2025), mas uma liminar suspendeu parte das exigências do decreto. Fontes: https://forbes.com.br/carreira/2026/11/va-e-vr-devem-ser-aceitos-em-qualquer-maquininha-a-partir-de-sabado/, https://exame.com/brasil/meu-vr-ainda-passa-em-qualquer-maquininha-o-que-vale-apos-a-liminar/
- Um projeto de código aberto de finanças (fin-my) trata as operadoras de benefício como "bancos" cujo saldo fica fora do saldo total, o mesmo princípio que você escolheu. Fonte: https://github.com/RafaelKC/fin-my/issues/272
- Concorrentes citados em listas de 2026: Mobills e Organizze (controle pessoal, com uso por casais e integração bancária no Organizze), Splitwise e Tricount (acerto de contas em grupo, "quem deve o quê"), YNAB (orçamento com metas). As informações vêm de listas e blogs, não de testes dos produtos. Fontes: https://www.mobills.com.br/blog/apps-de-controle-financeiro/, https://monitordomercado.com.br/noticias/271743-os-melhores-aplicativos-para-casais-controlarem-o-dinheiro-juntos/, https://apps.apple.com/br/app/tricount-dividir-contas/id349866256

## Q1. [Produto] Qual solução você usa ou já usou, e o que faltava nela?

Isso define com o que o produto realmente compete.

A. A planilha de Excel que está virando o sistema é a referência principal
B. Já usei aplicativos de controle pessoal (Mobills, Organizze ou parecidos)
C. Já usei aplicativos de acerto de contas (Splitwise, Tricount)
D. Não analisei concorrentes
X. Other (please specify)

[Answer]: A. "somente a planilha". — 2026-12-06T01:21:08Z **Mode:** chat

## Q2. [Produto] O que torna o produto diferente dos concorrentes?

A. A divisão proporcional à renda no casal, junto com a visão pessoal consolidada do dinheiro
B. A privacidade da renda entre os membros (ver só a proporção)
C. O VR/VA como saldo separado, com análise de onde e quando é gasto
D. Ainda não definido
X. Other (please specify)

[Answer]: A. A divisão proporcional à renda junto com a visão pessoal consolidada; "o vr seria algo a mais" (complemento, não o diferencial principal). — 2026-12-06T01:21:08Z **Mode:** chat

## Q3. [Produto] Para quantas pessoas e com que objetivo o produto está sendo feito?

A. Por enquanto, para você e sua esposa
B. Para lançar publicamente, gratuito
C. Para lançar publicamente, com plano pago no futuro
D. Ainda não definido
X. Other (please specify)

[Answer]: X. Other: uso principal agora por você; depois da produção, abrir para pessoas próximas; lançamento público só no futuro. O momento é de validar o MVP, sem investimento. — 2026-12-06T01:21:08Z **Mode:** chat

## Q4. [Produto] Construir, comprar ou buscar parceria para os dados do VR/VA?

A pesquisa não encontrou API pública de extrato das operadoras, e o suporte de agregadores não foi confirmado.

A. Começar com lançamento manual e investigar agregador ou parceria depois, sem bloquear a produção
B. Consultar agregadores (Pluggy, Belvo) antes de construir o VR/VA
C. Buscar parceria direta com uma ou mais operadoras
D. Ainda não definido
X. Other (please specify)

[Answer]: A. "podemos seguir com a ideia de manual": VR/VA com lançamento manual, sem travar a produção; agregador ou parceria investigados depois. — 2026-12-06T01:21:08Z **Mode:** chat

## Q5. [Produto] Integração com bancos (Open Finance) para as entradas e o patrimônio?

Concorrentes como o Organizze oferecem integração bancária.

A. Fora desta frente: rendimentos e patrimônio são informados à mão
B. Considerar numa frente futura
C. Entra nesta frente
D. Ainda não definido
X. Other (please specify)

[Answer]: B. Numa frente futura: "o open finance é uma ideia para o futuro, seria o essencial para isso, o problema é que necessita investimento e no momento a ideia é só validar o mvp". Nesta frente, rendimentos e patrimônio são informados à mão. — 2026-12-06T01:21:08Z **Mode:** chat

## Q6. [Produto] Como acompanhar os investimentos?

A. Caixinhas atualizadas à mão (aplicar, resgatar, atualizar o valor)
B. Caixinhas à mão agora, integração com corretoras ou bancos no futuro
C. Integração com corretoras ou bancos nesta frente
D. Ainda não definido
X. Other (please specify)

[Answer]: B. Caixinhas à mão agora; no futuro, os dados viriam do Open Finance. — 2026-12-06T01:21:08Z **Mode:** chat

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- A referência atual é só a planilha de Excel; nenhum aplicativo concorrente foi usado (Q1).
- O diferencial é a divisão proporcional à renda junto com a visão pessoal consolidada; o VR/VA é um complemento (Q2).
- Uso principal agora por você; depois da produção, abrir para pessoas próximas; lançamento público só no futuro; o momento é de validar o MVP sem investimento (Q3).
- VR/VA com lançamento manual, sem travar a produção; agregador ou parceria investigados depois (Q4).
- Open Finance é essencial no futuro, mas fica fora desta frente por exigir investimento; rendimentos e patrimônio informados à mão (Q5).
- Investimentos em caixinhas à mão agora; no futuro, via Open Finance (Q6).
- Decisão de construir ou comprar: construir tudo nesta frente, sem serviço pago de terceiros (Q3, Q4, Q5, Q6).

- Looks correct
- Request changes

[Answer]: Looks correct
