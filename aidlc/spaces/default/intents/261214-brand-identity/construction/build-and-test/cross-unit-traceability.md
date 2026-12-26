# Rastreabilidade entre as unidades: identidade visual Aconchego

Gerada em 2026-12-16 a partir de `aidlc engine sensor-traceability --stage build-and-test`, que junta o `traceability.json` das cinco unidades.

**Veredito: passou.** Os 51 requisitos de `requirements.md` (42 funcionais e 9 não funcionais) estão construídos em pelo menos uma unidade. Nenhum ficou descoberto, e nenhum foi passado de uma unidade para outra sem que alguma o construísse.

Onde um requisito pede comportamento no navegador, a coluna "Onde é conferido" diz onde o teste roda: Node (Vitest lendo arquivos ou funções), jsdom (Vitest com Testing Library) ou Chromium (Playwright emulando o Pixel 7).

## Requisitos funcionais

| ID | Unidade e arquivo que constrói | Onde é conferido |
|---|---|---|
| FR1.1 | U1: `src/ui-kit/tokens.css` | Node (`tokens.test.ts`) |
| FR1.2 | U1: `src/ui-kit/tokens.css` | Node (`tokens.test.ts`) |
| FR1.3 | U1: `src/ui-kit/brand/brand-rules.test.ts` | Node |
| FR1.4 | U1: `src/ui-kit/brand/brand-colors.ts`; U5: `src/ui-kit/brand/email-templates.test.ts` | Node |
| FR1.5 | U1: `src/app/globals.css` | Node (`brand-rules.test.ts`) |
| FR2.1 | U1: `src/app/layout.tsx` | Node e Chromium (`check-font-budget.mjs` sobre o build) |
| FR2.2 | U1: `src/app/globals.css` | jsdom e Chromium |
| FR2.3 | U1: `src/ui-kit/PersonBalanceCard/PersonBalanceCard.tsx` | jsdom |
| FR3.1 | U1: `src/ui-kit/brand/mascot-art.ts` | jsdom e Node |
| FR3.2 | U1: `src/ui-kit/brand/brand-rules.test.ts` | Node (varre `src` e os textos servidos) |
| FR3.3 | U1: `BrandMascot.tsx`; U2: `LandingPage.tsx`; U3: `painel/empty-blocks.test.tsx`; U4: `BalanceCard.tsx` | jsdom e Chromium |
| FR3.4 | U1: `src/ui-kit/BrandMascot/BrandMascot.test.tsx` | jsdom |
| FR4.1 | U1: `src/ui-kit/ThemeToggle/ThemeToggle.tsx` | jsdom e Chromium (`e2e/u1-brand/theme.spec.ts`) |
| FR4.2 | U1: `src/ui-kit/ThemeToggle/ThemeToggle.test.tsx` | jsdom e Chromium |
| FR4.3 | U1: `e2e/u1-brand/theme.spec.ts`; U3: `src/app/not-found.tsx` | Chromium |
| FR4.4 | U1: `src/ui-kit/Theme/ThemeProvider.tsx` | jsdom e Chromium |
| FR4.5 | U1: `src/ui-kit/Theme/ThemeProvider.test.tsx` | jsdom |
| FR4.6 | U1: `src/ui-kit/ThemeToggle/ThemeToggle.test.tsx` | jsdom e Chromium (teclado e foco) |
| FR5.1 | U2: `src/app/_landing/LandingPage.tsx` | jsdom e Chromium (`e2e/landing/landing.spec.ts`) |
| FR5.2 | U2: `src/app/_landing/landing-content.ts` | jsdom |
| FR5.3 | U2: `e2e/screenshots/landing-screens.spec.ts`; U4: `src/app/_landing/screens/painel.png` | Chromium (capturas refeitas) |
| FR5.4 | U2: `e2e/landing/landing.spec.ts` | Chromium (360, 1280 e 1920 px) |
| FR5.5 | U2: `src/app/_landing/landing-content.test.ts` | jsdom |
| FR5.6 | U2: `src/app/_landing/LandingPage.test.tsx` | jsdom |
| FR6.1 | U1: `src/app/(app)/painel/page.tsx`; U4: `src/app/(app)/ScreenHeader.tsx` | jsdom e Chromium (`e2e/u4-screens/`) |
| FR6.2 | U1: `e2e/u1-brand/panel.spec.ts`; U4: `src/ui-kit/Button/Button.tsx` | Chromium |
| FR6.3 | U4: `e2e/u4-screens/transactions.spec.ts` | Chromium |
| FR6.4 | U4: `src/testing/sheet-expectations.ts` | jsdom e Chromium (a suíte ponta a ponta inteira) |
| FR6.5 | U3: `src/ui-kit/Sheet/Sheet.tsx` | jsdom e Chromium (`e2e/u4-screens/sheets.spec.ts`) |
| FR7.1 | U3 e U4: `src/ui-kit/States/States.tsx` | jsdom e Chromium |
| FR7.2 | U3: `src/ui-kit/States/States.test.tsx` | jsdom |
| FR8.1 | U3: `src/app/not-found.tsx` | jsdom e Chromium (`e2e/u3-shared/not-found.spec.ts`) |
| FR8.2 | U3: `src/app/global-error.tsx` | jsdom |
| FR9.1 | U1: `src/ui-kit/BrandMascot/mascot.css`; U3: `src/app/globals.css` | Chromium (`e2e/u3-shared/motion.spec.ts`) |
| FR9.2 | U3: `src/ui-kit/motion/motion.test.ts` | Node e Chromium |
| FR10.1 | U5: `src/organizers/infrastructure/invitation-mailer.ts` | Node e Chromium (`e2e/u5-emails`) |
| FR10.2 | U5: `src/ui-kit/brand/email-templates.test.ts` | Node |
| FR11.1 | U1: `src/app/opengraph-image.tsx`; U5: `scripts/brand-kit.mjs` | Node |
| FR12.1 | U5: `docs/marca/README.md` | Node (`brand-guide.test.ts`) |
| FR12.2 | U5: `design-system/README.md` | Node |
| FR13.1 | U2: `landing-content.ts`; U3: `not-found.tsx`; U4: `boas-vindas/WelcomeScreen.tsx`; U5: `invitation-mailer.test.ts` | jsdom e Node |
| FR13.2 | U4: `src/app/LegalPage.tsx`; U5: `supabase/templates/recovery.html` | jsdom e Node |

## Requisitos não funcionais

| ID | Unidade e arquivo que constrói | Onde é conferido |
|---|---|---|
| NFR1 | U1: `src/ui-kit/tokens.test.ts`; U3: `src/ui-kit/tokens.css`; U5: `email-templates.test.ts` | Node |
| NFR2 | U3: `e2e/u3-shared/not-found.spec.ts` (e o axe da suíte inteira) | Chromium |
| NFR3 | U1: `scripts/check-font-budget.mjs`; U2: `lighthouserc.landing.json` | Node sobre o build; Chromium do Lighthouse |
| NFR4 | U1: `BrandMascot.test.tsx`; U3: `e2e/u3-shared/motion.spec.ts` | jsdom e Chromium |
| NFR5 | U3: `src/platform/http/security-headers.test.ts`; U5: `src/app/email/logo.png/route.tsx` | Node |
| NFR6 | U3: `src/ui-kit/Button/Button.test.tsx`; U5: `src/ui-kit/brand/brand-guide.test.ts` | `npm run verify` |
| NFR7 | U1: `theme.spec.ts`; U2: `landing.spec.ts`; U3: `Sheet.test.tsx`; U4: `e2e/u4-screens/account.spec.ts` | Chromium |
| NFR8 | U1: `docs/marca/fontes/OFL-Shantell-Sans.txt` | arquivos no repositório |
| NFR9 | U1: `e2e/u1-brand/theme.spec.ts` | Chromium (HTML do servidor, antes da hidratação) |

## Descobertos

Nenhum.
