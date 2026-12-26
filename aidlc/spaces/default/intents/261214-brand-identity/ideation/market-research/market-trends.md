# Tendências: identidade visual de produtos digitais

Origem: `ideation/intent-capture/intent-statement.md` (Problem Statement, Initiative Trigger) e as respostas em `market-research-questions.md`.

## 1. O "visual de IA" virou um sinal negativo

Com ferramentas que geram interfaces prontas, muitos produtos passaram a ter a mesma cara. A crítica não é que esse visual seja feio, mas que é fluente e esquecível. Isso pesa mais onde a marca importa, como num produto em que a pessoa confia o próprio dinheiro.

- Fontes: [UX Collective](https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c), [DEV: Users can tell when your UI was AI-generated](https://dev.to/olehvolos/users-can-tell-when-your-ui-was-ai-generated-and-they-dont-like-it-33kn), [Creative Bloq](https://www.creativebloq.com/ai/everything-looks-the-same-now-what).
- **Para o Orçabeto:** confirma a dor relatada por quem testou, que é o Problem Statement da intenção.

## 2. As correções que mais se repetem

As fontes convergem em poucas correções:

- **Trocar os padrões primeiro:** fonte, cor primária e arredondamento dos cantos.
- **Travar os tokens de um sistema próprio:** cores, tipografia e espaçamentos, em vez de deixar a ferramenta inventar a cada tela.
- **Testar com dados reais:** estados vazios, erros e nomes longos.
- **Mostrar o produto de verdade** na página de apresentação, em vez de uma ilustração genérica.

Fontes: [DEV: How to fix the AI-generated look](https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh), [21st.dev](https://21st.dev/blog/website-not-look-ai-generated), [Echai Ventures](https://echai.ventures/how-founders-use-ai/design-prototyping/how-do-i-stop-my-ai-generated-ui-from-looking-generic), [SaaS UI](https://www.saasui.design/blog/saas-ui-looks-ai-generated).

**Para o Orçabeto:** o UiKit já concentra os tokens num lugar só (`src/ui-kit/tokens.css`). A nova marca entra por eles e chega a todas as telas, como pede o alcance confirmado na intenção.

## 3. Ferramentas "anti-genérico" para agentes de código

Surgiram skills e listas de proibições feitas para tirar o visual genérico das telas geradas:

- a skill unslop;
- a lista "Anti AI slop" do ux-skill;
- os comandos do Impeccable.

Elas trabalham sobre a interface. Não criam a estratégia de marca.

Fontes: [heydamir/unslop](https://raw.githubusercontent.com/heydamir/unslop/main/README.md), [Anti AI slop ban list](https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list.md), [DEV: Impeccable](https://dev.to/ji_ai/impeccable-why-every-ai-generated-ui-looks-the-same-and-17-commands-to-fix-it-3e1a).

**Para o Orçabeto:** essas ferramentas servem de revisão e refino na construção (Q4 A), depois que a marca estiver definida.

## 4. Personagem e ilustração própria como diferencial

Marcas que vocês admiram usam um personagem ou um estilo de ilustração próprio para serem reconhecidas sem o logo, como o Duolingo e o Notion (Q3 B). É uma observação sobre essas marcas, não uma tendência medida.

**Para o Orçabeto:** o nome já sugere um personagem, o Beto (Q6 B). Isso combina com o território caloroso e feito à mão (Q2 A).

## 5. Restrições do nosso lado

- **Sem orçamento para recursos pagos** (Q5 A): só fontes e recursos gratuitos, com licença aberta.
- **Fontes servidas pelo próprio site**, por causa da política de segurança atual, que só aceita recursos do próprio domínio. A configuração está no projeto.
- **Acessibilidade e Lighthouse**, que já rodam na entrega de homologação, continuam valendo para a nova marca.

## Assumptions & Open Questions

- As tendências acima vêm de artigos de opinião e de blogs, não de estudos com usuários. Elas orientam, mas não provam o que o público brasileiro vai sentir [assumption].
