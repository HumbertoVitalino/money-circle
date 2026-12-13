# Requisitos: página de apresentação do Orçabeto e aviso de cookies

Intenção `261211-sales-landing-page`, escopo `express`, profundidade Minimal.

## Análise da intenção

**Pedido original:** "queria fazer algo para viabilizar a venda, começar com uma landpaging eu acho".

**O que se quer alcançar:** dar ao Orçabeto uma porta de entrada pública que explique o produto e convença um casal a criar a conta grátis. Hoje quem abre o endereço do produto sem estar logado cai direto na tela de entrar, sem nenhuma explicação (`codekb/money-circle/architecture.md`, Interação 13).

Respostas que fixam a direção (`requirements-analysis-questions.md`):

- **Objetivo:** apresentar o produto e levar ao cadastro gratuito, sem falar de preço por enquanto (Q1 A). Os termos em vigor (`2026-12-v1`) continuam como estão, com o produto gratuito.
- **Público:** casais que dividem as contas da casa (Q2 A).
- **Blocos:** abertura com botão, como funciona, privacidade e perguntas frequentes (Q3 A, B, C, D).
- **Imagens:** capturas de tela reais do app, com dados de exemplo (Q4 A).
- **Endereço:** o endereço principal `/`, para quem não está logado (Q5 A).
- **Telas e acabamento:** celular e computador, com favicon, imagem de compartilhamento e metadados de busca (Q6 A).
- **Serviços externos:** nenhum. Tudo é servido pelo próprio site (Q7 A).
- **Cookies:** um aviso com "Aceitar" na primeira visita, em todo o site, já separado por categorias (Q8 A). A explicação fica numa versão nova da política de privacidade (Q9 A). Esse pedido foi acrescentado durante a etapa: "precisamos também solicitar a aprovação dos cookies".

**Tipo:** melhoria num produto existente, que toca vários componentes (rota pública, layout raiz, UiKit, textos legais). **Complexidade:** padrão.

## Requisitos funcionais

### FR1. Página de apresentação no endereço principal

- **FR1.1** Quem abre `/` sem estar logado vê a página de apresentação, sem ser redirecionado.
  - Dado um visitante sem sessão, quando ele abre `/`, então a resposta é a página de apresentação (status 200), e não um redirecionamento para `/painel` ou `/entrar`.
- **FR1.2** Quem já está logado e abre `/` continua indo para o Painel, como hoje.
  - Dada uma pessoa com sessão, quando ela abre `/`, então é redirecionada para `/painel`, e de lá seguem as regras atuais (boas-vindas e "Antes de começar").
- **FR1.3** A página leva ao cadastro e à entrada.
  - Dado um visitante na página, quando ele toca em "Criar conta grátis", então vai para `/criar-conta`. Quando toca em "Entrar", vai para `/entrar`.
  - O botão "Criar conta grátis" aparece na abertura e de novo no fim da página.

### FR2. Conteúdo da página

- **FR2.1** Abertura: uma frase principal falando com casais que dividem as contas da casa, destacando a divisão proporcional à renda de cada um, com os botões do FR1.3.
- **FR2.2** "Como funciona": as funcionalidades que já existem no produto, cada uma com um título curto e uma frase. São elas: registro rápido de gastos, organizador compartilhado com convite por email, divisão proporcional à renda, cartões compartilhados com fatura e repasse, investimentos (caixinhas) e VR/VA.
  - A página só cita funcionalidades que existem no código publicado. Nenhuma funcionalidade futura é prometida.
- **FR2.3** "Privacidade": os compromissos da política em vigor, ditos sem exagero. São eles: os dados ficam no Brasil, não há anúncios, os dados não são vendidos e a pessoa pode excluir a conta e todos os dados quando quiser. O bloco tem links para a política de privacidade e para os termos de uso.
- **FR2.4** "Perguntas frequentes": no mínimo, "Quanto custa?" (é grátis, como dizem os termos em vigor), "Meus dados estão seguros?", "Como funciona a divisão pela renda?" e "Preciso que a outra pessoa também crie conta?". As respostas seguem o que o produto e os textos legais dizem hoje.
- **FR2.5** Capturas de tela reais do app, com dados de exemplo, servidas pelo próprio site. Cada imagem tem um texto alternativo que descreve o que ela mostra.
  - Nenhuma captura mostra dado de uma pessoa real (ver NFR4).

### FR3. Celular e computador

- **FR3.1** A página se adapta à largura da tela. No celular (a partir de 360 px) ela fica numa coluna só, e no computador (1280 px ou mais) usa a largura com mais de uma coluna onde fizer sentido. Não há rolagem horizontal em nenhuma largura entre 360 px e 1920 px.
- **FR3.2** A página usa a marca e os tokens que já existem (`BrandLockup`, fontes Fraunces e Inter, paleta "Grafite e coral") e respeita o tema claro, o escuro e o automático, como o resto do produto.

### FR4. Busca e compartilhamento

- **FR4.1** A página tem título e descrição próprios para buscadores.
- **FR4.2** O site tem favicon. O ícone aparece na aba do navegador em todas as páginas.
- **FR4.3** A página tem uma imagem de compartilhamento (Open Graph) com título e descrição.
  - Dado o link da página colado num aplicativo de mensagens, quando a prévia é gerada, então aparecem a imagem, o título e a descrição do Orçabeto.
- **FR4.4** O site publica `robots.txt` e `sitemap.xml`. O sitemap lista só as páginas públicas: `/`, `/entrar`, `/criar-conta`, `/termos-de-uso` e `/politica-de-privacidade`. O `robots.txt` pede aos buscadores que não indexem as telas do app.
  - O ambiente de homologação pede que nada seja indexado.

### FR5. Aviso de cookies

- **FR5.1** Na primeira visita, em qualquer página do site (a página de apresentação, as telas de entrar e o app), aparece um aviso de cookies. Ele fica visível até a pessoa tocar em "Aceitar".
- **FR5.2** O aviso diz em poucas palavras quais cookies o site usa e para quê, separados por categoria, e tem um link para a seção de cookies da política de privacidade (FR6).
  - Hoje existe uma categoria só, "Necessários": a sessão de login, o tema escolhido e o código de convite.
- **FR5.3** Ao tocar em "Aceitar", a escolha fica guardada no navegador junto com a versão do aviso, e o aviso não aparece mais.
  - Dada uma pessoa que já aceitou, quando ela volta ao site no mesmo navegador, então o aviso não aparece.
  - Dada uma versão nova do aviso, quando a pessoa volta, então o aviso aparece de novo.
- **FR5.4** O aviso é feito por categorias. Uma categoria que não seja "Necessários" só é ligada depois do aceite dessa categoria. Hoje não existe nenhuma, mas uma medição futura de visitas tem que passar por essa regra.
- **FR5.5** O aviso não cobre os botões principais nem impede ler os textos legais. Ele pode ser usado pelo teclado e pelo leitor de tela.

### FR6. Política de privacidade com seção de cookies

- **FR6.1** Uma versão nova da política de privacidade, com data de vigência, ganha a seção "Cookies". A seção lista cada cookie com nome, finalidade, categoria e duração.
  - A versão `2026-12-v2` não muda. A versão nova entra como arquivo novo, como pede a regra dos textos legais (BR21.4).
- **FR6.2** Quando a versão nova entra em vigor, toda conta passa de novo por "Antes de começar" para aceitá-la, como já acontece hoje.
- **FR6.3** O link do aviso de cookies (FR5.2) abre a seção "Cookies" da política em vigor.

## Requisitos não funcionais

- **NFR1 (nada de fora do site):** a página e o aviso não fazem nenhum pedido a outro domínio. A política de segurança do navegador (`src/platform/http/security-headers.ts`) não muda, e o teste `e2e/u1/privacy.spec.ts` continua passando, agora também em `/`.
- **NFR2 (acessibilidade):** a verificação de acessibilidade pelo axe não encontra nenhuma violação em `/`, com o aviso aberto e com o aviso fechado, no celular e no computador.
- **NFR3 (desempenho e busca):** na medição do Lighthouse para celular em homologação, `/` tem nota de pelo menos 90 em desempenho, acessibilidade, boas práticas e SEO.
- **NFR4 (dados nas imagens):** as capturas de tela mostram só nomes, emails e valores fictícios, criados para isso. Nenhuma vem de uma conta real de produção ou de homologação.
- **NFR5 (testes):** cada requisito funcional tem pelo menos um teste que o verifica. A estratégia é Minimal: um teste por requisito, mais o caminho feliz de cada componente novo. Toda a suíte existente continua passando, e o piso de 80% de cobertura de linhas se mantém.
- **NFR6 (idioma e formatos):** todos os textos estão em português do Brasil. Valores nas imagens aparecem em reais, no formato `R$ 1.234,56`.

## Restrições

- Os dados dos usuários ficam em São Paulo (`sa-east-1`), e as funções da Vercel em `gru1`. A página não cria nenhum dado novo de visitante no banco. A escolha do aviso fica só no navegador.
- Nenhuma senha, chave ou segredo vai para o código ou para o repositório.
- Uma versão publicada de um texto legal nunca muda. Qualquer mudança é uma versão nova, com data de vigência, e pede o aceite de novo.
- O trabalho segue o fluxo do time: branch curta a partir de `develop`, pull request com o CI verde, merge commit, publicação em homologação pelo `deliver.yml`. Depois, `develop` vai para `main` por pull request, e esse merge é a liberação para produção.
- Ao publicar a política nova, entre os passos manuais está entrar com a conta de teste de homologação e aceitar os textos de novo, porque a conferência da entrega para em "Antes de começar" (`knowledge/aidlc-shared/operacao-e-entrega.md`).
- O layout raiz lê o cookie do tema, então a página é gerada a cada pedido, e não de forma estática. Isso é aceitável nesta entrega.

## Premissas

- **[assumption]** O produto continua gratuito durante esta entrega, e o "Quanto custa?" das perguntas frequentes responde que é grátis. *Motivo:* Q1 A e os termos `2026-12-v1` ("sem custo").
- **[assumption]** O texto da página é escrito por nós e conferido por você na geração do código, antes de publicar. *Motivo:* não foi dado um texto pronto.
- **[assumption]** As capturas de tela saem do app rodando localmente, com uma conta de demonstração e dados fictícios. O roteiro não versionado `scripts/seed-demo.mjs` pode servir de base para esses dados. *Motivo:* NFR4.
- **[assumption]** A nota mínima de 90 no Lighthouse (NFR3) usa a mesma medição que a entrega já roda em homologação. *Motivo:* a entrega já mede o Lighthouse, mas sem um alvo registrado para páginas públicas.
- **[assumption]** O aviso de cookies também aparece para quem já tem conta, na primeira visita depois da publicação. *Motivo:* Q8 A pede o aviso em todo o site.

## Fora do escopo

- Preços, planos, cobrança, assinatura e período de teste (Q1 A).
- Lista de espera, formulário de contato comercial e qualquer captação além do cadastro (Q1 A).
- Medição de visitas, pixel de anúncios, chat e vídeos de outros sites (Q7 A).
- Página própria de "Política de cookies" (Q9 A: a explicação fica na política de privacidade).
- Depoimentos, blog e testes A/B.
- Trocar o domínio ou a configuração da Vercel.
- Corrigir a falta de `/cartoes` e `/investimentos` na exigência de aceite do `proxy`. É um defeito real, encontrado na varredura, que vai para um item separado (`codekb/money-circle/architecture.md`, "Superfície pública e CSP").

## Perguntas em aberto

- O texto final de cada bloco e de cada pergunta frequente, para você conferir na geração do código.
- Quais telas entram nas capturas. Sugestão: Painel, registro rápido, Divisão do mês e fatura do cartão compartilhado.
- A data de vigência da versão nova da política, combinada com o momento da publicação.
