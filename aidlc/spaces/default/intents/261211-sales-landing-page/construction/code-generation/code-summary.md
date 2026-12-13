# Resumo do código: página de apresentação e aviso de cookies

Branch: `feature/sales-landing-page`, criada a partir de `docs/261206-operation` e levando junto as mudanças locais. Nada foi commitado nem enviado. Os 18 passos do plano estão feitos e marcados:
- o Step 17 corrigiu o teste que dependia do ambiente (Loop-back 1 do Build and Test);
- o Step 18 trocou a direção visual da página, a seu pedido.

## O que foi construído

- **Página de apresentação em `/`** (`src/app/page.tsx`, `src/app/_landing/`): quem não tem sessão vê a página, e quem tem sessão vai para `/painel`.
- **A nova direção (Step 18)** tirou a cara de SaaS genérico que vinha do molde do Organizze. As referências foram só de princípios: o ponto de vista do Nubank, uma ideia por seção como na Apple, a conta na mão como na Wise e a voz honesta do Monzo. A página tem, nesta ordem:
  - **cabeçalho discreto**, que só ganha fundo depois que a página rola (`LandingHeader.tsx`);
  - **abertura editorial** com "Metade-metade nem sempre é **justo**.", em que "justo" fica em terracota, a frase de apoio, "Criar conta grátis", "Já tem conta? Entrar" e "Grátis. Sem cartão de crédito.";
  - **simulador da divisão** ao lado da abertura (`SplitSimulator.tsx`, `split-simulation.ts`):
    - tem as duas rendas e a conta do mês, e mostra a parte de cada um em R$ e em %, comparada com o metade-metade riscado;
    - usa `splitProportionally` de `src/shared-kernel/money.ts`, em centavos inteiros, a mesma regra da Divisão;
    - nada é guardado nem enviado;
  - **três seções do produto**, com captura grande numa moldura de celular feita em CSS: "Um gasto, um toque.", "Cada um paga o que cabe no seu bolso." e "A fatura do cartão da casa, sem planilha.";
  - **"E mais"**, um parágrafo editorial com o organizador e o convite, as caixinhas, o VR e o VA e o Painel;
  - **privacidade numa seção escura de ponta a ponta**: "O que é de vocês fica com vocês.", com três fatos curtos e os links legais;
  - **perguntas frequentes em layout editorial** e "Ainda com dúvidas?";
  - **fechamento** "Comecem pela conta deste mês." e **rodapé**.
- Saíram os rótulos em maiúsculas, os selos, a grade de cartões, os passos numerados, as abas e a barra fixa no celular.
- **Todos os textos da página** ficam num único arquivo, `src/app/_landing/landing-content.ts`, para você revisar.
- **Capturas de tela** em `src/app/_landing/screens/*.png`: Painel, registro rápido, Divisão e fatura. Mostram só um casal fictício ("Ana Exemplo" e "Bruno Exemplo", com valores em BRL) e foram geradas por `npm run shots:landing` contra o ambiente local.
- **Metadados** (título, descrição, Open Graph, canonical), **favicon** (`src/app/icon.svg`), **imagem de compartilhamento** (`src/app/opengraph-image.tsx`), **`robots.txt`** e **`sitemap.xml`**. O robots só libera a indexação quando `VERCEL_ENV === "production"`.
- **Aviso de cookies em todo o site** (`src/ui-kit/CookieNotice/`, `src/account/domain/cookie-consent.ts`):
  - é uma faixa não modal com "Aceitar" e o link para `/politica-de-privacidade#cookies`;
  - a escolha é gravada no cookie `cookie_consent` junto com a versão do aviso;
  - as categorias estão prontas para uma categoria futura de medição.
  - Enquanto a faixa está aberta, a barra de navegação, o (+) e os toasts sobem para não ficar embaixo dela (`globals.css`).
- **Política de privacidade `2026-12-v3`**, vigente desde **2026-12-11**, com a seção "Cookies" (nome, finalidade, categoria e duração de cada cookie). A semente de homologação passou a aceitar a v3. Os títulos das políticas ganharam âncoras (`markdown.ts`, `LegalText.tsx`).

## Arquivos

- **Novos:**
  - `src/account/domain/cookie-consent.ts`
  - `src/account/legal/privacy-policy/2026-12-v3.md`
  - `src/app/_landing/` (`LandingPage.tsx`, `LandingHeader.tsx`, `SplitSimulator.tsx`, `split-simulation.ts`, `landing-content.ts`, `root-destination.ts`, `public-routes.ts`, `screens.ts`, `screens/*.png`). `ScreenTabs.tsx` e `StickySignupBar.tsx` chegaram a existir no Step 9 e saíram no Step 18.
  - `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/icon.svg`, `src/app/opengraph-image.tsx`
  - `src/ui-kit/CookieNotice/CookieNotice.tsx`
  - `playwright.screenshots.config.ts`
  - `e2e/screenshots/landing-screens.spec.ts`
  - `e2e/support/consent-state.ts`
  - `e2e/landing/landing.spec.ts`, `e2e/landing/cookie-notice.spec.ts`
- **Alterados:**
  - `src/app/page.tsx`, `src/app/layout.tsx` e `src/app/globals.css`
  - `src/account/legal/catalog.ts` e `src/account/legal/markdown.ts`
  - `src/ui-kit/LegalDocumentDialog/LegalText.tsx`
  - `scripts/seed-reference-versions.mjs`
  - `playwright.config.ts` e `playwright.homologacao.config.ts`
  - `package.json` (script `shots:landing`)
  - `e2e/u7-benefits/legal.spec.ts`, que agora lê do catálogo a política em vigor
  - testes em `src/account/legal/`
  - `graphify-out/`
- **Removido:** `AGENTS.md` na raiz. Ele foi criado por um `next dev` rodado durante o trabalho e não era seu.

## Decisões e desvios do plano

- O consentimento nos specs que já existiam virou um objeto de `storageState` (`consentStorageState(baseURL)`), em vez de um arquivo gravado pelo `global-setup.ts`. Assim ele funciona também na configuração de homologação, que não tem setup global. O `global-setup.ts` não mudou.
- `robots.ts` e `sitemap.ts` só exportam a rota. As regras ficam em `src/app/_landing/public-routes.ts`. Sem `APP_ORIGIN`, o sitemap sai vazio, em vez de inventar um endereço.
- Arquivos fora da lista do plano, todos necessários para os requisitos: `globals.css` (FR5.5), `LegalText.tsx` (FR6.3) e `e2e/u7-benefits/legal.spec.ts` (fixava a v2 como atual).
- Ficaram de fora, de propósito: depoimentos, notas nas lojas, imprensa, número de usuários, preços e promoções. O produto não tem esses dados.

## Testes

- **Rodados e verdes, depois do Step 18:**
  - os 11 arquivos de unidade e de componente da entrega: 85 de 85. Entre eles, o `SplitSimulator.test.tsx` cobre o caso padrão, as rendas iguais, uma renda zero, um campo vazio ou inválido e a soma centavo a centavo;
  - os specs `e2e/landing/`: 12 de 12, no Chromium contra `next build` + `start`. Eles cobrem o axe em 8 combinações, as larguras de 360, 1280 e 1920 px, nenhum pedido externo, o simulador no navegador e o aviso de cookies;
  - `typecheck` e `lint`. O `format:check` só acusa `.ux-review/`, que é seu e não foi tocado.
- **Rodados depois do Step 17, antes da nova direção visual:**
  - `npm run test:coverage` passou, com 86,61% de linhas, acima do piso de 80%;
  - a ponta a ponta inteira passou: 123 de 123.
  - O Build and Test roda as duas suítes de novo sobre a página nova.
- **NFR3 (Lighthouse ≥ 90 em `/`): não atendido.**
  - O passo atual do `deliver.yml` mede só páginas com sessão e só desempenho, e `/` com sessão redireciona para `/painel`.
  - Medir `/` como visitante exige um passo novo, com as quatro categorias.
  - Além disso, o `robots.txt` de homologação bloqueia tudo (FR4.4), o que reprova a auditoria `is-crawlable` de SEO. A nota 90 de SEO só é alcançável medindo em produção ou ignorando essa auditoria.
  - Fica para o Deployment Pipeline.

## Para revisar antes da produção

- Os textos de `landing-content.ts` e da política v3.
- A data de vigência da v3. Se mudar, a semente e os testes acompanham.
- Os quatro PNG em `src/app/_landing/screens/`, que ainda não estão no git e precisam entrar no commit.
- A conta de teste de homologação aceita a v3 sozinha: `seed-dashboard-reference.mjs` grava `SEED_ACCEPTED_VERSIONS` a cada entrega.
