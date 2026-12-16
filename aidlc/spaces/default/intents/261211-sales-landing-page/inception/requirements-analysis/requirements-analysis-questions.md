# Perguntas da Análise de Requisitos: página de apresentação para vender o Orçabeto

Pedido original: "queria fazer algo para viabilizar a venda, começar com uma landpaging eu acho".

O que a análise do código mostrou e que pesa nestas perguntas:
- Hoje não existe página de apresentação: quem abre o endereço do produto sem estar logado cai direto na tela de entrar.
- O produto é gratuito: os termos de uso em vigor dizem "sem custo", e não há plano, preço nem assinatura no código. Para mostrar um preço ou cobrar, é preciso publicar uma versão nova dos termos, e isso faz todas as contas aceitarem os termos de novo.
- A segurança do navegador só aceita conteúdo do próprio site. Qualquer serviço de fora (análise de visitas, pixel de anúncio, chat, vídeo, formulário de terceiros) exige uma exceção testada e uma versão nova da política de privacidade, que hoje promete "não mostramos anúncios" e lista só Supabase, Vercel, Brevo e Google.
- A marca já existe no código: logo em SVG, a frase "Seu dinheiro, em ordem. Sozinho ou junto.", as fontes Fraunces e Inter, e a paleta "Grafite e coral" nos temas claro e escuro. Faltam favicon, imagem de compartilhamento e metadados para buscadores.

---

## Q1. [Produto] O que a página deve fazer pela venda agora?

Isto define o resto: se a página só apresenta o produto, ou se ela já fala de preço ou recolhe contatos de interessados.

A. Apresentar o produto e levar ao cadastro gratuito ("Criar conta"), sem falar de preço por enquanto
B. Apresentar o produto e recolher contatos de interessados (lista de espera para um plano pago futuro), além do cadastro gratuito
C. Apresentar o produto já com planos e preços (a cobrança fica para depois, mas os termos precisam de uma versão nova)
D. Apresentar o produto e avisar que um plano pago vem aí ("em breve"), sem preço e sem recolher contatos
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Para quem é a mensagem principal?

A frase da marca hoje é "Seu dinheiro, em ordem. Sozinho ou junto." O destaque do produto é a divisão das contas proporcional à renda de cada um.

A. Casais que dividem as contas da casa
B. Pessoas organizando o próprio dinheiro sozinhas
C. Os dois públicos, com o mesmo peso ("sozinho ou junto")
D. Grupos que dividem despesas: casais, famílias e quem mora junto
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Quais blocos a página deve ter? (select all that apply)

A. Abertura com a frase principal e o botão "Criar conta grátis" (e "Entrar" para quem já tem conta)
B. "Como funciona" e as principais funcionalidades: registro rápido, organizadores compartilhados, divisão por renda, cartões e fatura, investimentos, VR/VA
C. Privacidade e confiança: dados guardados no Brasil, sem anúncios, sem venda de dados, exclusão da conta quando você quiser
D. Perguntas frequentes
X. Other (please specify)

[Answer]: A, B, C, D

## Q4. [Produto] Que imagens a página usa?

A. Capturas de tela reais do app, com dados de exemplo
B. Ilustrações montadas com os componentes e a marca que já existem (cartões de saldo, lista de gastos), sem capturas de tela
C. Só texto e a marca, sem imagens do produto
X. Other (please specify)

[Answer]: A

## Q5. [Desenvolvedor] Onde a página fica?

Hoje o endereço principal (`/`) só redireciona para o Painel.

A. No endereço principal (`/`) para quem não está logado; quem já está logado continua indo direto para o Painel
B. Num endereço próprio (por exemplo `/conheca`), deixando o endereço principal como está
X. Other (please specify)

[Answer]: A

## Q6. [Desenvolvedor] Em que telas e com que acabamento ela precisa funcionar?

O app foi feito só para celular (coluna de até 480 px). Uma página de venda costuma ser aberta também no computador e compartilhada por link.

A. Funcionar bem no celular e no computador, e incluir favicon, imagem de compartilhamento (quando o link é colado no WhatsApp, por exemplo) e metadados para buscadores (`robots`, `sitemap`)
B. Funcionar bem no celular e no computador, sem os metadados de busca e compartilhamento por enquanto
C. Só no celular, como o app, com favicon e imagem de compartilhamento
X. Other (please specify)

[Answer]: A

## Q7. [Desenvolvedor] A página pode usar algum serviço de fora do site?

Qualquer serviço externo exige uma exceção na segurança do navegador e uma versão nova da política de privacidade.

A. Nenhum: tudo servido pelo próprio site, sem mudar a segurança nem a política (as visitas ficam sem medição por enquanto)
B. Só uma medição de visitas que não use cookies e não identifique a pessoa (por exemplo a análise da própria Vercel), com a política atualizada
C. Medição de visitas e pixel de anúncios (Meta, Google Ads), para medir campanhas pagas, com a política atualizada
X. Other (please specify)

[Answer]: A

## Q8. [Produto] Como o pedido de aprovação dos cookies funciona?

Pedido seu durante a etapa: "precisamos também solicitar a aprovação dos cookies". Hoje o site guarda só cookies necessários: a sessão de login, o tema escolhido (claro ou escuro) e o código de convite (1 hora). Com a resposta "Nenhum" na Q7, não há cookies de medição nem de anúncio para a pessoa recusar.

A. Aviso na primeira visita, em todo o site (página de apresentação, telas de entrar e app), que explica os cookies usados e pede "Aceitar"; a escolha fica guardada e o aviso não volta. O aviso já é feito para separar categorias, para que uma medição futura só ligue com aceite
B. Aviso com "Aceitar" e "Recusar" e preferências por categoria: os necessários ficam sempre ligados, e o do tema é opcional (quem recusa usa o tema automático do aparelho)
C. Só um aviso informativo com "Entendi" e o link para a explicação, sem pedir aprovação, já que todos os cookies de hoje são necessários
X. Other (please specify)

[Answer]: A

## Q9. [Produto] Onde fica a explicação dos cookies?

A política de privacidade atual não fala de cookies. Uma versão nova da política faz toda conta aceitar os textos de novo na tela "Antes de começar".

A. Numa versão nova da política de privacidade, com uma seção de cookies (todas as contas aceitam de novo)
B. Numa página própria, "Política de cookies", separada da política de privacidade e sem pedir novo aceite das contas
X. Other (please specify)

[Answer]: A
