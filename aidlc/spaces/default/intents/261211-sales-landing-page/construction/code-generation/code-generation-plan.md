# Plano de geração de código: página de apresentação e aviso de cookies

## Summary

- Builds: página de apresentação em `/` para visitantes, aviso de cookies em todo o site, política de privacidade 2026-12-v3 com a seção "Cookies", favicon, imagem de compartilhamento, `robots.txt` e `sitemap.xml`
- Touches: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/_landing/`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/icon.svg`, `src/app/opengraph-image.tsx`, `src/account/domain/cookie-consent.ts`, `src/ui-kit/CookieNotice/`, `src/account/legal/` (catálogo, markdown, política v3), `scripts/seed-reference-versions.mjs`, `e2e/` (configuração, setup, specs novos), `playwright.config.ts`, `playwright.homologacao.config.ts`, `package.json` (script)
- Tests: 9 arquivos de teste de unidade e de componente (Vitest) e 2 specs ponta a ponta (Playwright), com um teste por requisito, FR1 a FR6 e NFR1 a NFR6

Requisitos: `aidlc/spaces/default/intents/261211-sales-landing-page/inception/requirements-analysis/requirements.md`. Base de código: `aidlc/spaces/default/codekb/money-circle/`. Escopo `express`, sem unidades e sem histórias de usuário, então cada passo aponta para os requisitos FR e NFR.

Ordem dos testes (Testing Contract, `test-after`): cada camada é implementada e, logo em seguida, ganha os seus testes, que rodam antes de passar à próxima.

Nada de banco: esta entrega não cria tabela, coluna nem migração. A escolha do aviso de cookies fica só num cookie do navegador.

## Passos

- [x] **Step 1. Branch e executor de testes.** Criar a branch `feature/sales-landing-page` a partir da branch atual `docs/261206-operation` (`git switch -c feature/sales-landing-page`), levando junto as mudanças locais que já estão na árvore de trabalho. A partir de `origin/develop` o git recusou, por conflito com o `intents.json` local, e você escolheu partir da branch atual: o pull request para `develop` mostra também os commits de Operação da 261206 até a `docs/261206-operation` entrar em `develop`. Não use stash, reset nem checkout por cima. Em seguida, confira que `npx vitest run --project unit src/account/legal/catalog.test.ts` roda e passa, antes de qualquer teste novo. *(regra do time: branch curta a partir de `develop`)*

- [x] **Step 2. Domínio: consentimento de cookies (implementar).** Criar `src/account/domain/cookie-consent.ts`, com funções puras, sem I/O:
  - `COOKIE_CONSENT_COOKIE = "cookie_consent"`, `COOKIE_NOTICE_VERSION = "2026-12-v1"` e `COOKIE_CONSENT_MAX_AGE` (365 dias);
  - o tipo `CookieCategory = "necessary"` (só a categoria que existe hoje; o tipo é uma união, então uma categoria futura entra nele);
  - `COOKIE_CATALOG`: a lista de `{ name, purpose, category, duration }` dos cookies de hoje: `sb-<projeto>-auth-token` (sessão de login, 400 dias), `session_meta` (último uso e versões aceitas, 400 dias), `theme` (tema escolhido, 365 dias), `invite_code` (convite aberto, 1 hora) e o próprio `cookie_consent` (a sua escolha, 365 dias). Os textos ficam em pt-BR;
  - `serializeConsent(version, categories)` e `parseConsent(value)`, com o formato `<versão>:<categoria>,<categoria>`. Um valor inválido vira `null`;
  - `needsNotice(value)`: é `true` quando não há escolha ou quando a escolha é de outra versão;
  - `isCategoryAllowed(value, category)`: `necessary` é sempre `true`; as outras só com o aceite gravado na versão atual.
  *(FR5.2, FR5.3, FR5.4)*

- [x] **Step 3. Domínio: testes.** Criar `src/account/domain/cookie-consent.test.ts` e rodar. O teste cobre:
  - ida e volta de `serialize`/`parse`;
  - `needsNotice` sem cookie, com valor inválido, com versão antiga e com a versão atual;
  - `isCategoryAllowed` para `necessary` sem nenhuma escolha e para uma categoria não aceita;
  - o catálogo com nome, finalidade e duração em todo item.
  *(FR5.3, FR5.4)*

- [x] **Step 4. Textos legais: política 2026-12-v3 (implementar).**
  - Criar `src/account/legal/privacy-policy/2026-12-v3.md`, igual à `2026-12-v2.md`, com três mudanças: "O que mudou nesta versão" passa a falar da seção de cookies; entra uma seção nova `## Cookies`, antes de "Por quanto tempo guardamos", que lista cada cookie do `COOKIE_CATALOG` com nome, finalidade, categoria ("Necessários") e duração, e diz que hoje não há cookies de medição nem de anúncio; e as datas de vigência são ajustadas.
  - A `2026-12-v2.md` não muda.
  - Acrescentar a v3 em `LEGAL_DOCUMENTS` (`src/account/legal/catalog.ts`), com `effectiveFrom` igual ao dia da geração deste código (no fuso de Brasília) e `whatChanged: "A política agora explica os cookies que o Orçabeto usa."`.
  - Atualizar `SEED_ACCEPTED_VERSIONS` em `scripts/seed-reference-versions.mjs` para a política `2026-12-v3`.
  - Em `src/account/legal/markdown.ts`, dar um `id` a cada título `##`, gerado do texto: minúsculas, sem acentos, com hífens. Assim `## Cookies` vira `id="cookies"`, e o link `#cookies` funciona.
  *(FR6.1, FR6.2, FR6.3)*

- [x] **Step 5. Textos legais: testes.** Rodar os testes de `src/account/legal/`:
  - `catalog.test.ts`: a v3 passa a ser a atual a partir da sua data, e a v2 continua atual no dia anterior;
  - `seed-versions.test.ts`: a semente aceita a v3, e o segundo teste passa a usar a data da v3;
  - `markdown.test.ts`: o título `## Cookies` ganha `id="cookies"`, e um título com acento gera um id sem acento;
  - novo `src/account/legal/cookie-section.test.ts`: a v3 tem a seção `## Cookies` e cita o nome de cada item do `COOKIE_CATALOG`, para que o aviso e a política não se desencontrem.
  *(FR6.1, FR6.3)*

- [x] **Step 6. Endereço principal e rotas públicas (implementar).**
  - `src/app/page.tsx`: lê a identidade (`getIdentity` com os cookies do pedido). Com sessão, chama `redirect("/painel")`, como hoje. Sem sessão, mostra a `LandingPage`. A decisão fica numa função pura, `rootDestination(identity)` em `src/app/_landing/root-destination.ts`. A página exporta `metadata` com título "Orçabeto · As contas da casa, divididas do jeito justo", descrição, `openGraph` e `alternates.canonical`.
  - `metadataBase` vem de `APP_ORIGIN`, que já existe. Nenhuma variável de ambiente nova.
  - `src/app/robots.ts`: em produção (`VERCEL_ENV === "production"`, variável que a própria Vercel define), libera `/`, `/entrar`, `/criar-conta`, `/termos-de-uso` e `/politica-de-privacidade`, bloqueia os prefixos do app e aponta o sitemap. Em qualquer outro ambiente (homologação, local), bloqueia tudo. A regra fica numa função pura, `robotsFor(env, origin)`.
  - `src/app/sitemap.ts`: as cinco páginas públicas sobre `APP_ORIGIN` (`sitemapFor(origin)`).
  - `src/app/icon.svg`: o símbolo da marca (o mesmo desenho do `BrandLockup`), como favicon.
  - `src/app/opengraph-image.tsx`: uma imagem de 1200x630 gerada pelo `next/og`, com o nome, a frase e as cores da marca, sem buscar nada de fora.
  - O `matcher` do `proxy` não muda: `robots.txt`, `sitemap.xml` e as imagens são públicos para ele.
  *(FR1.1, FR1.2, FR4.1, FR4.2, FR4.3, FR4.4)*

- [x] **Step 7. Endereço principal e rotas públicas: testes.** Criar e rodar:
  - `src/app/_landing/root-destination.test.ts`: sem identidade, mostra a página; com identidade, vai para `/painel`;
  - `src/app/robots.test.ts`: produção libera as páginas públicas e bloqueia o app; homologação e local bloqueiam tudo;
  - `src/app/sitemap.test.ts`: as cinco páginas, com a origem dada.
  *(FR1.1, FR1.2, FR4.4)*

- [x] **Step 8. Capturas de tela com dados fictícios (implementar).**
  - Criar `playwright.screenshots.config.ts` e `e2e/screenshots/landing-screens.spec.ts`, mais o script `"shots:landing": "playwright test --config playwright.screenshots.config.ts"` no `package.json`.
  - O spec roda contra o app e o Supabase **locais** e monta, pela própria interface e com os helpers de `e2e/support/`, um casal fictício: "Ana Exemplo" e "Bruno Exemplo", emails `@teste.local`, organizador "Casa", rendas e alguns gastos de exemplo, incluindo um cartão compartilhado com fatura.
  - Depois ele salva, no Pixel 7 e no tema claro, quatro PNG em `src/app/_landing/screens/`: `painel.png`, `registro-rapido.png`, `divisao.png` e `fatura.png`.
  - A configuração padrão do Playwright passa a ignorar `**/screenshots/**`, então o spec não roda no CI.
  - Rodar o script uma vez (`npm run db:start` antes, se o Supabase local não estiver de pé) e incluir os PNG gerados.
  *(FR2.5, NFR4, NFR6)*

- [x] **Step 9. Página de apresentação (implementar).** Criar `src/app/_landing/`:
  - `landing-content.ts`: todos os textos em pt-BR, num só lugar;
  - `LandingPage.tsx` (componente de servidor), com os blocos abaixo;
  - **Abertura:** `BrandLockup`, a frase principal para casais (a divisão das contas pela renda de cada um), uma linha de apoio, "Criar conta grátis" (`/criar-conta`, `data-testid="landing-signup"`), "Entrar" (`/entrar`, `data-testid="landing-signin"`) e a captura do Painel;
  - **Como funciona:** seis cartões (registro rápido, organizador compartilhado com convite, divisão pela renda, cartões compartilhados com fatura e repasse, investimentos, VR/VA), cada um com título e frase, e as capturas do registro rápido, da Divisão e da fatura;
  - **Privacidade:** dados no Brasil, sem anúncios, sem venda de dados, exclusão da conta quando quiser, com links para `/politica-de-privacidade` e `/termos-de-uso`;
  - **Perguntas frequentes:** com `<details>`/`<summary>`, no mínimo "Quanto custa?" (grátis, conforme os termos em vigor), "Meus dados estão seguros?", "Como funciona a divisão pela renda?" e "Preciso que a outra pessoa também crie conta?";
  - **Fechamento:** "Criar conta grátis" de novo (`data-testid="landing-signup-bottom"`) e um rodapé com os links legais.
  - **Layout:** fora do `AppShell`, com uma coluna no celular e duas colunas a partir de `md`/`lg`, largura máxima de cerca de 1120 px e nenhuma rolagem horizontal entre 360 e 1920 px. Usa os tokens e as classes semânticas, então o tema claro, o escuro e o automático já funcionam.
  - **Imagens:** com `next/image`, por import estático dos PNG, e com texto alternativo descritivo.
  - Usa `Button` do UiKit (ou `Link` com o mesmo estilo) e `data-testid` em todo elemento interativo.
  - **Inspiração pedida por você: a landing page do Organizze (https://www.organizze.com.br/).** Usamos só a estrutura e os padrões, sem copiar textos, marca ou imagens. A página fica com estas peças, nesta ordem:
    - **Cabeçalho fixo:** a marca à esquerda; à direita, "Entrar" (`landing-header-signin`) e "Criar conta grátis" em destaque (`landing-header-signup`).
    - **Abertura:** um título curto, de uma linha, falando direto com "vocês"; uma linha de apoio; um botão principal; o microtexto "Grátis. Sem cartão de crédito." logo abaixo; e três selos com ícone e texto verdadeiro: "Dados guardados no Brasil", "Sem anúncios" e "Grátis para usar". Ao lado, ou abaixo no celular, a captura do Painel.
    - **Rótulo acima de cada título de seção:** uma palavra em maiúsculas (por exemplo "TUDO NUMA TELA", "COMO COMEÇAR" e "PRIVACIDADE"), com títulos curtos.
    - **"Tudo numa tela":** abas acessíveis (componente cliente, com `role="tablist"` e navegação por setas) para o Painel, o registro rápido, a Divisão e a fatura. Cada aba mostra a sua captura e um texto curto, e as abas trocam de lugar com a imagem entre o celular e o computador.
    - **"Como começar":** 4 passos numerados de 01 a 04 (criar a conta, criar o organizador da casa e convidar, informar a renda de cada um, registrar os gastos e ver a divisão), com uma captura em outra coluna.
    - **Funcionalidades:** uma grade de cartões curtos (título e uma linha) com as seis funcionalidades do FR2.2.
    - **Privacidade:** a lista de compromissos (FR2.3), com o botão "Criar conta grátis".
    - **Perguntas frequentes:** um acordeão (FR2.4), seguido de "Ainda com dúvidas?", com o link para a política e o email de contato que já existe (`PRIVACY_CONTACT_EMAIL`, lido no servidor; quando ele está vazio, o link não aparece).
    - **Rodapé:** a marca, uma frase curta de posicionamento, os links (Entrar, Criar conta, Política de privacidade, Termos de uso) e o ano.
    - **Barra fixa no celular:** "Criar conta grátis" preso ao pé da tela, que aparece só depois de a abertura sair de vista. Quando a faixa de cookies está aberta, a barra fica acima dela, sem as duas se cobrirem.
    - **Fica de fora, de propósito:** depoimentos, notas nas lojas, logos de imprensa, número de usuários, preços, promoções e contagem regressiva. O produto não tem esses dados, e inventá-los seria enganoso. Também ficam de fora conexão bancária e fotos de banco de imagens, que não existem ou viriam de fora do site.
  *(FR1.3, FR2.1, FR2.2, FR2.3, FR2.4, FR2.5, FR3.1, FR3.2, NFR6)*

- [x] **Step 10. Página de apresentação: testes.** Criar `src/app/_landing/LandingPage.test.tsx` (Testing Library) e rodar. O teste confere:
  - os dois "Criar conta grátis" e o "Entrar", com os destinos certos;
  - os títulos dos quatro blocos;
  - as seis funcionalidades;
  - a resposta de "Quanto custa?" com "grátis";
  - que toda imagem tem `alt` não vazio;
  - os links para a política e os termos.
  *(FR1.3, FR2.1 a FR2.5)*

- [x] **Step 11. Aviso de cookies (implementar).**
  - Criar `src/ui-kit/CookieNotice/CookieNotice.tsx` (componente cliente), uma faixa no rodapé que não é modal. Ela tem `role="region"` e `aria-label="Aviso de cookies"`, e mostra:
    - um texto curto: o Orçabeto usa só cookies necessários, para manter você conectado, lembrar o tema e abrir convites;
    - o resumo por categoria, a partir do `COOKIE_CATALOG`;
    - o link "Saiba mais" para `/politica-de-privacidade#cookies`;
    - o botão "Aceitar" (`data-testid="cookie-accept"`).
  - "Aceitar" grava `cookie_consent` com `serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"])`, com `Path=/`, `Max-Age` de 365 dias, `SameSite=Lax` e `Secure` em https, e esconde a faixa.
  - A faixa fica acima da `BottomNav` (`--bottom-nav-offset`), sem cobrir o (+) nem os botões principais da página.
  - Em `src/app/layout.tsx`, o servidor lê o cookie `cookie_consent` (o layout já lê os cookies) e só monta `<CookieNotice />` quando `needsNotice(valor)`. Assim, quem já aceitou não vê a faixa piscar.
  *(FR5.1, FR5.2, FR5.3, FR5.5)*

- [x] **Step 12. Aviso de cookies: testes.** Criar `src/ui-kit/CookieNotice/CookieNotice.test.tsx` e rodar. O teste confere:
  - que a faixa aparece com o texto e o link `#cookies`;
  - que "Aceitar" grava `cookie_consent=2026-12-v1:necessary` e some;
  - que o botão é alcançável pelo teclado e tem nome acessível.
  *(FR5.2, FR5.3, FR5.5)*

- [x] **Step 13. Ponta a ponta (configuração).**
  - Em `e2e/global-setup.ts`, gravar um `storageState` com o cookie `cookie_consent` já aceito para o host da `baseURL`, em `coverage/playwright/consent-state.json` (fora do git).
  - `playwright.config.ts` e `playwright.homologacao.config.ts` passam a usar esse estado em `use.storageState`, para que os specs que já existem não esbarrem na faixa.
  - Os specs do aviso começam com um contexto limpo.
  *(NFR5: a suíte existente continua passando)*

- [x] **Step 14. Ponta a ponta (specs novos).** Criar `e2e/landing/landing.spec.ts` e `e2e/landing/cookie-notice.spec.ts` e rodar. Eles verificam:
  - visitante em `/` recebe a página (status 200, sem redirecionamento), e os botões levam a `/criar-conta` e `/entrar`;
  - quem entrou e abre `/` vai para `/painel`;
  - nenhum pedido sai da própria origem ao abrir `/` (NFR1);
  - o axe não encontra violação AA em `/`, nos temas claro e escuro, com a faixa aberta e fechada, no Pixel 7 e numa janela de 1280 px (NFR2);
  - não há rolagem horizontal em 360, 1280 e 1920 px (FR3.1);
  - as metatags de título, descrição e `og:image` e o favicon estão presentes (FR4.1 a FR4.3);
  - `robots.txt` bloqueia tudo fora da produção, e `sitemap.xml` lista as cinco páginas (FR4.4);
  - num contexto limpo, a faixa aparece em `/`, em `/entrar` e numa tela do app; depois de "Aceitar", ela some e não volta ao recarregar; com um cookie de versão antiga, ela volta (FR5.1, FR5.3);
  - o link da faixa abre a política na seção "Cookies" (FR6.3).
  *(FR1 a FR6, NFR1, NFR2)*

- [x] **Step 15. Publicação e Lighthouse.**
  - Se o passo de Lighthouse do `.github/workflows/deliver.yml` mede uma lista de caminhos, acrescentar `/` com a nota mínima de 90 em desempenho, acessibilidade, boas práticas e SEO. Se ele não aceita lista nem notas, registrar a lacuna no `code-summary.md`, sem mudar o fluxo.
  - Registrar, no `code-summary.md` e na lista de passos manuais, que a homologação precisa aceitar de novo a política v3 com a conta de teste, caso a semente não cubra isso.
  *(NFR3, FR6.2)*

- [x] **Step 16. Verificação e rastreabilidade.**
  - Rodar `npm run typecheck`, `npm run lint`, `npm run format:check` e os comandos de `unit-test-instructions.md`.
  - Preencher a rastreabilidade (Step 5 da etapa) e o `code-summary.md`, com os arquivos, as decisões e os testes que não rodaram aqui, cada um com o motivo.
  *(NFR5)*

- [x] **Step 17. Correção do Build and Test (Loop-back 1).** O teste "is undefined when APP_ORIGIN is missing or empty" falha na suíte completa, porque `siteOrigin(value = process.env.APP_ORIGIN)` usa a variável de ambiente como valor padrão do parâmetro.
  - Tirar o valor padrão: a assinatura passa a ser `siteOrigin(value: string | undefined)`, e quem chama passa `process.env.APP_ORIGIN` de propósito.
  - Revisar os outros testes desta entrega que leem `process.env` (robots, sitemap, página, layout) para usarem `vi.stubEnv` e `vi.unstubAllEnvs`, sem depender do ambiente da suíte.
  - Rodar o comando de unidade de `unit-test-instructions.md`, `npm run typecheck`, `npm run lint` e `npm run test:coverage` (unidade + integração), que precisa passar inteiro e com o piso de 80%.
  *(NFR5; detalhes em `../build-and-test/test-results.md` › Loop-Back Log)*

- [x] **Step 18. Nova direção visual da página: menos "SaaS genérico", mais marca.** Pedido seu (mensagem 0a56c18c): a página parecia um SaaS genérico feito por IA, e você pediu que grandes empresas servissem de referência. Este passo **substitui a parte de inspiração no Organizze do Step 9**. Os requisitos FR1 a FR6 e NFR1 a NFR6 continuam valendo.
  - **O que dava a cara genérica, e sai:**
    - rótulo em maiúsculas acima de todo título ("TUDO NUMA TELA");
    - selos em pílula na abertura;
    - grade de seis cartões com ícone;
    - passos numerados de 01 a 04;
    - abas de capturas;
    - faixa final "Prontos para…?";
    - barra fixa de cadastro no celular;
    - títulos vagos ("Como funciona", "Tudo numa tela");
    - tudo centralizado e simétrico.
  - **Referências** (só os princípios; nenhum texto, marca ou imagem delas):
    - **Nubank:** um ponto de vista claro dito em português simples, com tipografia grande e confiante;
    - **Apple:** uma ideia por seção, o produto grande na tela, muito espaço em branco e alternância de seções claras e escuras de ponta a ponta;
    - **Wise:** mostrar a conta, não prometer, com uma calculadora de verdade logo na abertura;
    - **Monzo:** uma voz honesta e com personalidade, falando do problema real das pessoas.
  - **Nova estrutura, em `src/app/_landing/`:**
    1. **Cabeçalho discreto:** marca à esquerda; "Entrar" e "Criar conta grátis" à direita (`landing-header-signin`, `landing-header-signup`). O cabeçalho fica fixo e ganha fundo só depois da rolagem.
    2. **Abertura editorial, alinhada à esquerda:**
       - título grande em Fraunces (entre 3 e 6 rem, com `clamp`), com um ponto de vista: por exemplo, "Metade-metade nem sempre é justo.", com uma palavra destacada no tom terracota (`--gold`);
       - uma frase de apoio dizendo o que o Orçabeto faz;
       - o botão "Criar conta grátis" (`landing-signup`), "Já tem conta? Entrar" (`landing-signin`) e o microtexto "Grátis. Sem cartão de crédito.";
       - **ao lado** (abaixo, no celular), o simulador.
    3. **Simulador da divisão, como na Wise** (componente cliente `SplitSimulator.tsx`):
       - três campos em BRL: "Renda de quem ganha mais", "Renda de quem ganha menos" e "Conta do mês", com valores iniciais fictícios, por exemplo R$ 6.500, R$ 4.500 e R$ 2.000;
       - o resultado aparece na hora: a parte de cada um em reais e em porcentagem, ao lado do "metade-metade" riscado para comparar;
       - o cálculo usa `splitProportionally` de `src/shared-kernel/money.ts`, em centavos inteiros e sem ponto flutuante, que é a mesma regra da Divisão do app;
       - nada é gravado nem enviado (NFR1), e há um aviso pequeno: "Simulação. Nada do que você digita é guardado.";
       - acessível: `label` em cada campo, resultado em `aria-live="polite"` e `data-testid` nos campos e no resultado.
    4. **O produto grande, uma ideia por seção, como na Apple.** São três seções alternadas, cada uma com um título curto e concreto, uma ou duas frases e uma captura grande (com moldura de celular desenhada em CSS, sem imagem de fora):
       - registrar um gasto (`registro-rapido.png`): "Um gasto, um toque.";
       - a Divisão (`divisao.png`): "Cada um paga o que cabe no seu bolso.";
       - o cartão da casa (`fatura.png`): "A fatura do cartão da casa, sem planilha.".
    5. **"E mais":** uma linha editorial, sem cartões nem ícones, com as funcionalidades que faltam do FR2.2: organizador compartilhado com convite, investimentos em caixinhas, VR e VA, e o Painel (`painel.png`, menor).
    6. **Privacidade numa seção escura de ponta a ponta:** uma frase forte em Fraunces ("O que é de vocês fica com vocês.") e três fatos curtos em tipografia grande, sem lista de checagem: dados guardados no Brasil, sem anúncios e sem venda de dados, e excluir a conta quando quiser. Mais os links da política e dos termos (FR2.3).
    7. **Perguntas frequentes em layout editorial:** a pergunta em serifa na coluna da esquerda (no computador), com `<details>` sem caixa nem borda pesada, e as mesmas quatro perguntas, no mínimo (FR2.4). Depois vem "Ainda com dúvidas?".
    8. **Fechamento:** uma frase curta e o segundo "Criar conta grátis" (`landing-signup-bottom`), sem faixa colorida.
    9. **Rodapé simples:** marca, frase de posicionamento, links legais e ano.
  - **Texto:** voz direta e humana, sem "solução", "plataforma", "potencialize" nem frases de efeito vazias. Tudo continua em `landing-content.ts`, só com o que o produto faz hoje e com valores fictícios em BRL.
  - **Visual:**
    - só os tokens e as fontes da marca: fundo quente `--background`, quase-preto `--primary`, terracota `--gold` como acento raro, Fraunces nos títulos e Inter no texto;
    - muito espaço vertical entre seções;
    - grade assimétrica no computador (por exemplo, 7/5 colunas);
    - sem gradientes, sombras exageradas ou emojis;
    - movimento discreto só com `prefers-reduced-motion: no-preference`;
    - temas claro, escuro e automático, e nenhuma rolagem horizontal entre 360 e 1920 px (FR3).
  - **Arquivos que saem:** `ScreenTabs.tsx` e `StickySignupBar.tsx`, se não forem mais usados. O ajuste da barra fixa no aviso de cookies (`--cookie-notice-offset`) continua, porque ele serve à barra de navegação do app.
  - **Testes (test-after):**
    - `SplitSimulator.test.tsx` cobre o caso padrão, as rendas iguais (50/50), uma renda zero, um campo vazio ou inválido e a soma das partes igual à conta, centavo a centavo;
    - atualizar `LandingPage.test.tsx` para a nova estrutura;
    - atualizar `e2e/landing/landing.spec.ts` e `cookie-notice.spec.ts`: sai o teste da barra fixa; entram o simulador funcionando no navegador, o axe nas mesmas 8 combinações, as larguras de 360, 1280 e 1920 px e nenhum pedido externo;
    - rodar o comando de unidade das instruções, os dois specs de `e2e/landing/`, `typecheck`, `lint` e `format:check`.
  *(FR1.3, FR2.1 a FR2.5, FR3.1, FR3.2, NFR1, NFR2, NFR6)*

## Premissas

- A data de vigência da política v3 é o dia da geração do código. Você pode pedir outra data antes do merge, mas a semente e os testes precisam acompanhar a mudança.
- O texto da política v3 repete a v2 e só acrescenta a seção de cookies. Você confere o texto legal antes da produção, como foi feito com a v2.
- As frases da página são uma proposta nossa, reunidas em `landing-content.ts` para você revisar e ajustar num lugar só.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:659eeafd0f30d494769a14c4e83a9b19b2edf307f334337a60dc7f241f6e15b0",
  "contract_sha256": "sha256:f7beb30365b91b6647b1c452d04cc9a4d3acdc03e181f7afd85dbbebd4e5fd9a"
}
```
