# Instruções de teste: U5, emails, kit e guia da marca

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta unidade não acrescenta nenhuma dependência.

- **Vitest:** o projeto `unit` roda `src/**/*.test.{ts,tsx}` (`vitest.config.ts`).
- **node --test:** os testes dos scripts em `scripts/*.test.mjs`.
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, contra `next build` e `next start`.
- **Pré-requisito da ponta a ponta:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`), como nas outras suítes. O teste do logotipo não precisa de sessão.
- **Integração com o banco:** esta unidade não tem, porque não muda banco nem acesso a dados.

## Comandos desta unidade

Rode da raiz do repositório.

Unidade:

```bash
npx vitest run --project unit src/organizers/infrastructure/invitation-mailer.test.ts src/ui-kit/brand src/ui-kit/tokens.test.ts
```

Scripts do Auth:

```bash
node --test scripts/apply-auth-config.test.mjs scripts/check-auth-config.test.mjs
```

Ponta a ponta desta unidade:

```bash
npx playwright test e2e/u5-emails
```

## Volume (estratégia Standard)

De 5 a 8 testes por parte mudada, mais o fluxo de ponta a ponta do logotipo.

| Requisito | Onde é testado |
| --- | --- |
| FR10.1 | `invitation-mailer.test.ts`; `email-templates.test.ts`; `e2e/u5-emails/email-logo.spec.ts` |
| FR10.2 | `invitation-mailer.test.ts`; `email-templates.test.ts` (estilo em linha, sem fonte de fora) |
| FR11.1 | `brand-kit.test.ts` |
| FR12.1 | `brand-guide.test.ts` |
| FR12.2 | `brand-guide.test.ts` (pasta antiga só com o aviso) |
| FR13.1, FR13.2 | `invitation-mailer.test.ts`; `email-templates.test.ts` |
| NFR1 | `invitation-mailer.test.ts` e `email-templates.test.ts` (só cores de `BRAND_COLORS`) |
| NFR5 | `src/platform/http/security-headers.test.ts`, sem mudança; `email-logo.spec.ts` (o logotipo vem do próprio site) |
| NFR6 | a suíte inteira, no Build and Test e no CI |

Regressões dirigidas desta mudança:

- os links dos dois modelos do Auth não mudam;
- o assunto do convite e dos modelos não muda;
- os nomes no convite continuam escapados;
- o convite continua sem valores e sem endereço de email no corpo (NFR7.7 da primeira entrega).

Casos de erro e de borda:

- nome de quem convida vazio (vira "Alguém");
- nomes com `<`, `&` e aspas;
- pose da gatinha sem SVG no kit, ou SVG que não bate com o desenho;
- arquivo citado pelo guia que não existe.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.

## Dublês

- **SMTP:** o transporte falso de `invitation-mailer.test.ts`, como hoje.
- **Supabase Management API:** o `fetch` falso de `apply-auth-config.test.mjs`, como hoje.
- Não se compara imagem por pixel. O tamanho dos PNG é lido do cabeçalho do arquivo. A aparência dos emails é conferida por você no Gmail, em homologação.

## Dados de teste

- Nomes e links fictícios nos testes de unidade.
- Nada vem de homologação ou de produção.
