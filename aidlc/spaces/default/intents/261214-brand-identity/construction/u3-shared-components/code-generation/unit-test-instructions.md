# Instruções de teste: U3, componentes comuns e páginas de erro

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta unidade não acrescenta nenhuma dependência.

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos componentes (`vitest.config.ts`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, com axe, contra `next build` e `next start`.
- **Pré-requisito da ponta a ponta:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`). As contas com sessão vêm dos helpers de `e2e/support/`.
- **Integração com o banco:** esta unidade não tem, porque não muda banco nem acesso a dados. A suíte de integração existente roda no Build and Test.

## Comandos desta unidade

Rode da raiz do repositório.

Unidade e componentes:

```bash
npx vitest run --project unit src/ui-kit/Sheet src/ui-kit/States src/ui-kit/Toast src/ui-kit/Button src/ui-kit/TextField src/ui-kit/AmountField src/ui-kit/OrganizerTabs src/ui-kit/TransactionRow src/ui-kit/ConfirmDialog src/ui-kit/CookieNotice src/ui-kit/LegalDocumentDialog src/ui-kit/brand src/ui-kit/motion src/app/not-found.test.tsx src/app/global-error.test.tsx "src/app/(app)/painel" src/platform/http
```

Ponta a ponta desta unidade:

```bash
npx playwright test e2e/u3-shared e2e/admin/admin.spec.ts e2e/u1-brand e2e/landing/cookie-notice.spec.ts
```

O teste de CSS do movimento (passo 4) fica em `src/ui-kit/motion/` (por exemplo `motion.test.ts`). Se ficar em outro lugar, o comando acima inclui o caminho escolhido.

## Volume (estratégia Standard)

De 5 a 8 testes por componente mudado, mais os fluxos de ponta a ponta que os requisitos pedem.

| Requisito | Onde é testado |
| --- | --- |
| FR4.3 | `e2e/u3-shared/not-found.spec.ts` (botão de tema) |
| FR6.5 | `Sheet.test.tsx` |
| FR7.1, FR7.2 | `States.test.tsx` |
| FR8.1 | `not-found.test.tsx`; `not-found.spec.ts` (404 e as duas voltas); `e2e/admin/admin.spec.ts` |
| FR8.2 | `global-error.test.tsx` |
| FR9.1 | o teste de CSS do movimento; `Sheet.test.tsx`; `Toast.test.tsx`; `motion.spec.ts` (caso normal) |
| FR9.2, NFR4 | o teste de CSS do movimento; `motion.spec.ts` (caso reduzido e troca de tema) |
| FR13.1 | `States.test.tsx`; `not-found.test.tsx`; `global-error.test.tsx`; `brand-rules.test.ts` |
| NFR2 | `not-found.spec.ts` (axe nos dois temas) |
| NFR5 | `src/platform/http/security-headers.test.ts`, sem mudança |
| NFR6 | a suíte inteira, no Build and Test e no CI |

Regressões dirigidas desta mudança:

- as telas que usam `EmptyState` só com o texto continuam funcionando;
- `/admin` continua respondendo 404 para conta comum, com a página nova.

Casos de erro e de borda:

- falha ao ler a sessão no "não encontrado" (leva ao início);
- `stackLevel` fora de 0 a 2;
- erro geral sem `digest`;
- aviso que some enquanto outro aparece.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução por arquivo. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.

## Dublês

- **Navegação do Next:** `next/navigation` falso, como nos testes atuais.
- **Sessão no "não encontrado":** `getIdentity` falso nos testes de componente; contas reais criadas pelos helpers na ponta a ponta.
- **Tema e movimento:** `matchMedia` falso no jsdom; `page.emulateMedia` no Playwright, para `prefers-color-scheme` e `prefers-reduced-motion`.
- Não se testa o traço da gatinha por imagem. A aparência é conferida por você em homologação.

## Dados de teste

- **Ponta a ponta:** contas novas criadas pelos helpers de `e2e/support/`. Nada vem de homologação ou de produção.
