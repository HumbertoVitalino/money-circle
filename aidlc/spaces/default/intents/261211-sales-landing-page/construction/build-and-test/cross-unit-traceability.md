# Rastreabilidade final: página de apresentação e aviso de cookies

Escopo `express`, sem unidades: todo requisito foi construído na geração de código, em nível de etapa. Os dados vêm de `aidlc engine sensor-traceability --stage build-and-test`.

## Resultado

**Não passa: 1 requisito sem cobertura (NFR3).** Os outros 27 estão cobertos.

## Cobertura por requisito

| ID | Coberto | Etapa | Arquivo |
| --- | --- | --- | --- |
| FR1.1 | sim | code-generation | `src/app/page.tsx` |
| FR1.2 | sim | code-generation | `src/app/_landing/root-destination.ts` |
| FR1.3 | sim | code-generation | `src/app/_landing/LandingPage.tsx` |
| FR2.1 | sim | code-generation | `src/app/_landing/SplitSimulator.tsx` |
| FR2.2 | sim | code-generation | `src/app/_landing/LandingPage.tsx` |
| FR2.3 | sim | code-generation | `src/app/_landing/LandingPage.tsx` |
| FR2.4 | sim | code-generation | `src/app/_landing/LandingPage.test.tsx` |
| FR2.5 | sim | code-generation | `src/app/_landing/screens.ts` |
| FR3.1 | sim | code-generation | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) |
| FR3.2 | sim | code-generation | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) |
| FR4.1 | sim | code-generation | `src/app/page.tsx` |
| FR4.2 | sim | code-generation | `src/app/icon.svg` |
| FR4.3 | sim | code-generation | `src/app/opengraph-image.tsx` |
| FR4.4 | sim | code-generation | `src/app/_landing/public-routes.ts` |
| FR5.1 | sim | code-generation | `src/app/layout.tsx` |
| FR5.2 | sim | code-generation | `src/ui-kit/CookieNotice/CookieNotice.tsx` |
| FR5.3 | sim | code-generation | `src/account/domain/cookie-consent.ts` |
| FR5.4 | sim | code-generation | `src/account/domain/cookie-consent.test.ts` |
| FR5.5 | sim | code-generation | `e2e/landing/cookie-notice.spec.ts` (Chromium pelo Playwright) |
| FR6.1 | sim | code-generation | `src/account/legal/privacy-policy/2026-12-v3.md` |
| FR6.2 | sim | code-generation | `src/account/legal/catalog.ts` |
| FR6.3 | sim | code-generation | `src/account/legal/markdown.ts` |
| NFR1 | sim | code-generation | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) |
| NFR2 | sim | code-generation | `e2e/landing/landing.spec.ts` (axe no Chromium pelo Playwright) |
| NFR3 | **não** | (nenhuma) | (nenhum) |
| NFR4 | sim | code-generation | `e2e/screenshots/landing-screens.spec.ts` |
| NFR5 | sim | code-generation | `vitest.config.ts` |
| NFR6 | sim | code-generation | `src/app/_landing/landing-content.ts` |

## Sem cobertura

- **NFR3 (Lighthouse mobile ≥ 90 nas quatro categorias, em homologação):** nada mede isso hoje, por dois motivos.
  - O passo de Lighthouse do `.github/workflows/deliver.yml` mede só páginas com a sessão da conta de teste, e só desempenho e LCP. Com sessão, `/` redireciona para `/painel`.
  - O `robots.txt` de homologação bloqueia tudo (FR4.4), o que reprova a auditoria `is-crawlable` e impede a nota 90 em SEO nesse ambiente.

  O Deployment Pipeline, mais adiante neste plano, é a etapa que pode acrescentar a medição de `/` como visitante. A meta de SEO em homologação precisa da sua decisão.

Nenhum requisito foi repassado de uma unidade para outra.
