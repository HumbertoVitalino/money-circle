# Instruções de teste: página de apresentação e aviso de cookies

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta entrega não acrescenta nenhuma dependência.

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos testes de componente (`vitest.config.ts`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, axe por `@axe-core/playwright`, contra `next build` e `next start`, com o Supabase local.
- **Pré-requisito da ponta a ponta e das capturas:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`).

## Comandos desta entrega

Rode da raiz do repositório.

Unidade e componentes (os arquivos novos e os alterados por esta entrega):

```bash
npx vitest run --project unit src/account/domain/cookie-consent.test.ts src/account/legal/catalog.test.ts src/account/legal/seed-versions.test.ts src/account/legal/markdown.test.ts src/account/legal/cookie-section.test.ts src/app/_landing/root-destination.test.ts src/app/robots.test.ts src/app/sitemap.test.ts src/app/_landing/LandingPage.test.tsx src/app/_landing/SplitSimulator.test.tsx src/ui-kit/CookieNotice/CookieNotice.test.tsx
```

Ponta a ponta (os specs novos):

```bash
npx playwright test e2e/landing/landing.spec.ts e2e/landing/cookie-notice.spec.ts
```

Capturas de tela para a página (não é teste; gera os PNG do Step 8 do plano):

```bash
npm run shots:landing
```

## Volume (estratégia Minimal)

Um teste por requisito, mais o caminho feliz de cada componente novo:

| Requisito | Onde é testado |
| --- | --- |
| FR1.1, FR1.2 | `root-destination.test.ts`; `e2e/landing/landing.spec.ts` |
| FR1.3 | `LandingPage.test.tsx`; `landing.spec.ts` |
| FR2.1 a FR2.5 | `LandingPage.test.tsx` |
| FR3.1, FR3.2 | `landing.spec.ts` (larguras 360, 1280 e 1920; temas claro e escuro) |
| FR4.1 a FR4.3 | `landing.spec.ts` (metatags e favicon) |
| FR4.4 | `robots.test.ts`, `sitemap.test.ts`; `landing.spec.ts` |
| FR5.1 a FR5.5 | `cookie-consent.test.ts`, `CookieNotice.test.tsx`; `cookie-notice.spec.ts` |
| FR6.1 a FR6.3 | `catalog.test.ts`, `seed-versions.test.ts`, `markdown.test.ts`, `cookie-section.test.ts`; `cookie-notice.spec.ts` |
| NFR1 | `landing.spec.ts` (nenhum pedido a outro domínio em `/`) |
| NFR2 | `landing.spec.ts` (axe, faixa aberta e fechada) |
| NFR3 | Lighthouse da entrega em homologação (não roda aqui) |
| NFR4, NFR6 | revisão das capturas geradas pelo `shots:landing` (dados fictícios, pt-BR, BRL) |
| NFR5 | a suíte inteira no Build and Test |

Cada arquivo de teste cobre o caminho feliz e pelo menos dois casos de erro ou de borda. Por exemplo: cookie ausente, inválido ou de versão antiga; robots em produção e fora dela; identidade presente e ausente.

## Metas de cobertura

O piso do projeto é de 80% de linhas (`vitest.config.ts`), e o Build and Test o confere na suíte inteira, não nesta execução por arquivo. Esse limite nunca é reduzido para uma etapa passar. Os comandos acima não usam `--coverage`, então o limite global não os derruba.

## Dublês e dados de teste

- Nos testes de unidade, as funções puras (`rootDestination`, `robotsFor`, `sitemapFor` e as de `cookie-consent`) recebem a identidade, o ambiente e a origem como argumentos. Não há dublê de rede nem de banco.
- O `CookieNotice` é testado com `document.cookie` do jsdom, limpo antes de cada teste.
- A ponta a ponta cria contas novas pelos helpers de `e2e/support/account.ts`. Os specs do aviso abrem um contexto sem o `storageState` de consentimento.
- As capturas usam só pessoas e valores fictícios ("Ana Exemplo", "Bruno Exemplo", `@teste.local`), criados no Supabase local. Nada vem de homologação ou de produção.
