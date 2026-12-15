# Análise competitiva: identidade visual

Origem: `ideation/intent-capture/intent-statement.md` (Problem Statement, Target Customer, Success Metrics) e as respostas em `market-research-questions.md`.

## O que estamos comparando

Esta análise compara **identidade visual e posicionamento**, não funcionalidades. A pergunta é: o que faz um app de finanças parecer "uma marca" e não "mais um app gerado"?

As pessoas que testaram não compararam o Orçabeto com nenhum produto específico (Q1: não identificado). Por isso, os grupos abaixo são as referências naturais da categoria, escolhidas pela pesquisa, e não citações de quem testou.

## Grupos de referência

| Grupo | Exemplos | O que fazem com a marca | O que tiramos disso | Fonte |
|---|---|---|---|---|
| Organizadores financeiros brasileiros | Mobills, Organizze | Posicionamento funcional: "controle de gastos e orçamento", tempo de mercado e Open Finance como argumentos | A categoria brasileira fala de controle, não de relação nem de casa: há espaço para uma marca calorosa | [App Store: Organizze](https://apps.apple.com/BR/app/id677699286) |
| Finanças para casais e divisão de contas | Honeydue, Splitwise, Tricount | Honeydue: fundo branco, tipografia cinza e preta, um acento vermelho forte, frase "Outsmart Money, Together". Splitwise: verde e tons suaves | O "juntos" é o centro da mensagem desses produtos, mas o visual deles é minimalista e pouco memorável | [DesignRush: Honeydue](https://www.designrush.com/best-designs/apps/honeydue), [YellowSlice: Splitwise](https://yellowslice.in/bed/?p=12024), [Product Hunt: Honeydue](https://www.producthunt.com/posts/honeydue-couples-finance-app) |
| Bancos digitais e marcas brasileiras com personalidade | Nubank, iFood, Natura (Q3 A) | Uma cor dona da marca, voz própria e reconhecível, presença cultural brasileira | Uma cor e uma voz próprias valem mais que muitos detalhes; é o que vocês admiram | Respostas Q3 |
| Produtos digitais de fora com visual próprio | Monzo, Duolingo, Notion (Q3 B) | Mascote ou personagem (Duolingo), cor dona da marca (Monzo), estilo de ilustração próprio (Notion) | Personagem e ilustração própria são as formas mais fortes de fugir do visual genérico | Respostas Q3 |

## O padrão "genérico de IA" que estamos evitando

Vários autores descrevem o mesmo conjunto de escolhas padrão das ferramentas de IA. Isso é o que as pessoas reconhecem quando dizem que um app "parece feito por IA":

- a fonte Inter e os componentes shadcn, com primária azul ou roxa;
- um "hero" de título, subtítulo e botão;
- cards todos iguais;
- gradientes e sombras padrão.

Fontes: [UX Collective](https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c), [DEV: How to fix the AI-generated look](https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh), [GeekyAnts](https://geekyants.com/blog/why-everything-your-ai-builds-looks-the-same), [Built In](https://builtin.com/articles/ai-design-slop-era).

**O Orçabeto hoje** usa a Inter, citada como a fonte padrão dessas ferramentas, com a Fraunces nos títulos e a paleta "Grafite e coral" (`src/app/layout.tsx`, `src/ui-kit/tokens.css`). A paleta já fugiu do azul e do roxo, mas a estrutura das telas e a tipografia ainda seguem o padrão.

## Oportunidade de diferenciação

**Hipótese:** nenhuma das referências acima junta três coisas:
1. calor de casa e feito à mão (Q2 A);
2. personalidade brasileira vibrante (Q2 C);
3. um personagem (Q6 B: "Beto", que cuida das contas).

Essa combinação atende às três sensações pedidas na intenção: acolhimento, confiança e bom humor brasileiro. É uma hipótese de pesquisa, não um resultado medido. Quem confirma são as mesmas pessoas que testaram, na rodada de retorno definida em Success Metrics.

## Assumptions & Open Questions

- O Beto como personagem é uma direção forte, mas precisa caber na seriedade que um app financeiro pede (confiança, Q4 da intenção). O equilíbrio entre mascote e confiança fica para as direções visuais [assumption].
- A análise não mediu como o público percebe cada concorrente; ela se apoia em descrições publicadas e nas referências que vocês deram [assumption].
