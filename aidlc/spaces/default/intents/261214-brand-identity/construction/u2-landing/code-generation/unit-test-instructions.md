# Instruções de teste: U2, apresentação

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta unidade não acrescenta nenhuma dependência.

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos componentes (`vitest.config.ts`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, com axe, contra `next build` e `next start`. As capturas usam `playwright.screenshots.config.ts` (`npm run shots:landing`).
- **Pré-requisito da ponta a ponta e das capturas:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`).
- **Integração com o banco:** esta unidade não tem, porque não muda banco nem acesso a dados. A suíte de integração existente roda no Build and Test.

## Comandos desta unidade

Rode da raiz do repositório.

Unidade e componentes:

```bash
npx vitest run --project unit src/app/_landing src/ui-kit/brand/brand-rules.test.ts src/ui-kit/BrandMascot src/ui-kit/Icon src/platform/http
```

Ponta a ponta desta unidade:

```bash
npx playwright test e2e/landing/landing.spec.ts e2e/landing/cookie-notice.spec.ts e2e/u1-brand/theme.spec.ts
```

Lighthouse da apresentação (depois de `npm run build`; sobe o `next start` e mede 3 vezes):

```bash
npx --yes @lhci/cli@0.16.1 autorun --config=lighthouserc.landing.json --collect.url=http://localhost:3000/ --collect.startServerCommand="npm run start" --upload.target=filesystem --upload.outputDir=.lighthouseci
```

## Volume (estratégia Standard)

De 5 a 8 testes por componente mudado, mais os fluxos de ponta a ponta que os requisitos pedem.

| Requisito | Onde é testado |
| --- | --- |
| FR5.1, FR5.4, NFR7 | `LandingPage.test.tsx`; `e2e/landing/landing.spec.ts` (larguras e colunas) |
| FR5.2 | `LandingPage.test.tsx` (título e faixa); `SplitSimulator.test.tsx` (rótulo "Exemplo") |
| FR5.3 | `landing.spec.ts` (as capturas carregam, com descrição); conferência visual das imagens |
| FR5.5 | `landing-content.test.ts`; `LandingPage.test.tsx` (rotas e links) |
| FR5.6 | `LandingPage.test.tsx` (regressão do espaço) |
| FR9.1, NFR4 | `BrandMascot.test.tsx`; `landing.spec.ts` (parada com "reduzir movimento") |
| FR11.1 | `landing.spec.ts` (título, descrição e imagem de compartilhamento) |
| FR13.1 | `landing-content.test.ts`; `brand-rules.test.ts` |
| NFR2 | `landing.spec.ts` (axe nos dois temas) |
| NFR3 | o Lighthouse acima |
| NFR5 | `src/platform/http/security-headers.test.ts`, sem mudança |
| NFR6 | a suíte inteira, no Build and Test |

Regressão dirigida desta mudança: "Criar conta grátis" com o espaço entre as palavras, no cabeçalho e no primeiro bloco.

Casos de erro e de borda:

- e-mail de contato ausente;
- simulador com a conta vazia, com renda ausente e com valor acima do limite;
- tela de 360 px com o aviso de cookies aberto.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução por arquivo. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.
- **Lighthouse:** desempenho, acessibilidade, boas práticas e SEO de pelo menos 0,9 na mediana de 3 medidas (NFR3). O limite não muda.

## Dublês

- **Navegação do Next:** `next/navigation` falso, como nos testes atuais.
- **Tema do aparelho:** `matchMedia` falso no jsdom; `page.emulateMedia` no Playwright, também para "reduzir movimento".
- Não se testa o traço da gatinha por imagem. A aparência é conferida por você em homologação.

## Dados de teste

- **Ponta a ponta e capturas:** contas novas criadas pelos helpers de `e2e/support/`, com o casal fictício "Ana Exemplo" e "Bruno Exemplo". Nada vem de homologação ou de produção.
- **Simulador:** valores fictícios em centavos inteiros.
