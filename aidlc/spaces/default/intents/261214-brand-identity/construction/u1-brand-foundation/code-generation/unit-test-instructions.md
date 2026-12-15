# Instruções de teste: U1, base da marca e botão de tema

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta unidade não acrescenta nenhuma dependência.

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos componentes (`vitest.config.ts`).
- **Testes de scripts:** os `scripts/*.test.mjs` rodam com o executor do próprio Node (`node --test`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, com axe, contra `next build` e `next start`.
- **Pré-requisito da ponta a ponta:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`).
- **Integração com o banco:** esta unidade não tem, porque não muda banco nem acesso a dados. A suíte de integração existente roda no Build and Test.

## Comandos desta unidade

Rode da raiz do repositório.

Unidade e componentes:

```bash
npx vitest run --project unit src/ui-kit/tokens.test.ts src/ui-kit/brand src/ui-kit/BrandMascot src/ui-kit/Icon src/ui-kit/Button src/ui-kit/AppShell src/ui-kit/Theme src/ui-kit/ThemeToggle src/ui-kit/ThemeSelector src/ui-kit/States src/ui-kit/PersonBalanceCard src/ui-kit/CategoryBars src/ui-kit/MyShareList src/ui-kit/MonthNav src/ui-kit/BottomNav src/ui-kit/CardList src/ui-kit/BlockErrorBoundary src/ui-kit/TransactionRow src/app/_landing/LandingPage.test.tsx src/organizers/infrastructure/invitation-mailer.test.ts src/platform/http "src/app/(app)/painel" "src/app/(app)/perfil/AccountItems.test.tsx" "src/app/(app)/perfil/account-handlers.test.ts"
```

Orçamento de fontes (testes do script):

```bash
node --test scripts/check-font-budget.test.mjs
```

Ponta a ponta desta unidade, com os testes existentes que ela mais afeta:

```bash
npx playwright test e2e/u1-brand e2e/u1/a11y.spec.ts e2e/u7/a11y-keyboard.spec.ts e2e/u4-balance/dashboard.spec.ts e2e/landing/landing.spec.ts
```

Orçamento de fontes sobre o build (precisa do build que o comando de ponta a ponta gera):

```bash
node scripts/check-font-budget.mjs
```

## Volume (estratégia Standard)

De 5 a 8 testes por componente novo, mais os fluxos de ponta a ponta que os requisitos pedem.

| Requisito | Onde é testado |
| --- | --- |
| FR1.1, FR1.2, NFR1 | `src/ui-kit/tokens.test.ts` |
| FR1.3, FR1.4, FR3.2 | `src/ui-kit/brand/brand-rules.test.ts` |
| FR1.5 | `tokens.test.ts` (a escala existe); `Button.test.tsx` |
| FR2.1 a FR2.3, NFR3, NFR8 | `brand-rules.test.ts`; `scripts/check-font-budget.test.mjs`; `PersonBalanceCard.test.tsx` (algarismos tabulares) |
| FR3.1, FR3.4 | `BrandMascot.test.tsx`; `Icon.test.tsx`; `AppShell.test.tsx`; `brand-rules.test.ts` (`icon.svg` igual ao gerado) |
| FR3.3 | `e2e/u1-brand/panel.spec.ts` (nenhuma gatinha nos blocos) |
| FR4.1, FR4.2, FR4.5, FR4.6 | `ThemeToggle.test.tsx`; `ThemeProvider.test.tsx`; `e2e/u1-brand/theme.spec.ts` |
| FR4.3 | `theme.spec.ts` (presença em cada tela); `ThemeSelector.test.tsx` (sincronia) |
| FR4.4, NFR9 | `theme.spec.ts` (classe no HTML do servidor); `account-handlers.test.ts` |
| FR6.1, FR6.2, FR6.3 (Painel) | testes dos componentes e blocos do Painel; `panel.spec.ts`; `e2e/u4-balance/dashboard.spec.ts` |
| FR9.1 (parte), NFR4 (parte) | `BrandMascot.test.tsx` |
| FR11.1 (imagem de compartilhamento) | `e2e/landing/landing.spec.ts` |
| NFR2 | `panel.spec.ts` e `e2e/u1/a11y.spec.ts`, nos dois temas |
| NFR5 | `src/platform/http/security-headers.test.ts`, sem mudança |
| NFR6 | a suíte inteira, no Build and Test |
| NFR7 | `theme.spec.ts` (360 px); `landing.spec.ts` (larguras de hoje) |

Regressões dirigidas desta mudança:

- o tema escolhido já sai na primeira pintura, sem piscar o outro;
- a cor da barra do navegador segue a escolha, e não só o aparelho;
- nenhum aviso nem item sob o mouse fica em damasco depois que `--accent` muda de papel.

Casos de erro e de borda:

- falha ao gravar o tema e dois toques seguidos;
- pedido de outra origem e valor de tema inválido;
- categoria sem ícone próprio;
- build ausente ou fontes acima do limite;
- saldo negativo, parcial e bloco que falha.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução por arquivo. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.

## Dublês

- **Gravação do tema:** nos componentes, uma função falsa que responde `true`, `false` ou demora. No servidor, o pote de cookies em memória que os testes de hoje já usam.
- **Tema do aparelho:** `matchMedia` falso no jsdom; `page.emulateMedia` no Playwright.
- **Navegação do Next:** `next/navigation` falso, como nos testes atuais.
- **Orçamento de fontes:** uma pasta temporária com arquivos de tamanho conhecido, no lugar do build.
- Não se testa o traço dos desenhos por imagem. A aparência é conferida por você em homologação.

## Dados de teste

- **Ponta a ponta:** contas novas criadas pelos helpers de `e2e/support/`, com dados fictícios. Nada vem de homologação ou de produção.
- **Varreduras:** leem os arquivos do próprio repositório. Cada uma também recebe um texto inventado que precisa falhar, para provar que funciona.
