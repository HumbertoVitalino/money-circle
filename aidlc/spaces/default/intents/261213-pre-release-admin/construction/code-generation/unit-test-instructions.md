# Instruções de teste: ajustes antes da primeira subida e painel administrativo

## Configuração do executor de testes

O projeto já tem tudo configurado, e esta entrega não acrescenta nenhuma dependência.

- **Vitest:**
  - o projeto `unit` roda `src/**/*.test.{ts,tsx}`, com jsdom e Testing Library nos componentes;
  - o projeto `integration` roda `tests/integration/**/*.test.ts` contra o Supabase local, com as migrações reaplicadas do zero e um arquivo por vez (`vitest.config.ts`).
- **Playwright:** `playwright.config.ts`, Chromium emulando o Pixel 7, `pt-BR`, axe, contra `next build` e `next start`.
- **Pré-requisito da integração e da ponta a ponta:** o Supabase local de pé (`npm run db:start`, que gera o `.env.local`).

## Comandos desta entrega

Rode da raiz do repositório.

Unidade e componentes:

```bash
npx vitest run --project unit src/admin-insights src/proxy.test.ts src/app/robots.test.ts src/app/_landing/LandingPage.test.tsx "src/app/(app)/admin" "src/app/(app)/perfil/AccountItems.test.tsx" src/testing
```

Integração (banco):

```bash
npx vitest run --project integration tests/integration/admin
```

Ponta a ponta:

```bash
npx playwright test e2e/admin e2e/landing/landing.spec.ts
```

## Volume (estratégia Minimal)

Um teste por requisito, mais o caminho feliz de cada componente novo:

| Requisito | Onde é testado |
| --- | --- |
| FR1.1, FR1.2 | `src/proxy.test.ts`; `e2e/admin/protected-routes.spec.ts` |
| FR2.1, FR2.3 | `tests/integration/admin/admin-insights.test.ts` |
| FR2.2 | revisão de `docs/operacao/admin.md`; o mesmo SQL é usado no setup de `e2e/admin/admin.spec.ts` |
| FR3.1 | `get-admin-overview.test.ts`; `e2e/admin/admin.spec.ts` (404 para conta comum) |
| FR3.2 | `src/app/robots.test.ts`; `admin.spec.ts` (nenhum link) |
| FR3.3, NFR2 | `admin-insights.test.ts` (sem chaves de pessoa) |
| FR3.4 a FR3.6 | `admin-insights.test.ts` (cenário semeado); `AdminPanel.test.tsx` |
| FR3.7, FR3.8 | `metrics.test.ts`, `admin-insights.test.ts`, `AdminPanel.test.tsx` |
| FR4.1 a FR4.4 | `admin-insights.test.ts` (idempotência, `job_run_log`, dias sem registro) |
| FR5.1 a FR5.3 | `LandingPage.test.tsx`; `e2e/landing/landing.spec.ts` |
| FR6.1, FR6.2 | `AccountItems.test.tsx`; `landing.spec.ts` ou `admin.spec.ts` (link no Perfil) |
| NFR1 | `admin-insights.test.ts` (privilégios e RLS); a regra do ESLint no lint |
| NFR3 | `admin-insights.test.ts` mede o tempo de `app.admin_overview` sobre o volume de referência já usado pelos testes de desempenho da U4, quando ele está carregado |
| NFR4 | `admin.spec.ts` (axe); `format.test.ts` |
| NFR5 | a suíte inteira no Build and Test |
| NFR6 | todas as migrações reaplicadas do zero na integração, e o `deliver.yml` |

Cada arquivo cobre o caminho feliz e pelo menos dois casos de erro ou de borda. Por exemplo:

- conta comum e conta administradora;
- `days` fora de 30 e 90;
- dia sem gravação;
- dia sem nenhum pedido (sem divisão por zero);
- aceite pendente e sessão parada.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas (`vitest.config.ts`). O Build and Test confere esse piso na suíte inteira, não nesta execução por arquivo. Ele nunca é reduzido para uma etapa passar.
- Os comandos acima não usam `--coverage`.

## Dublês e dados de teste

- **Unidade:** usa o dublê em memória de `src/testing/in-memory.ts` para as duas funções novas. As funções puras de `domain/` recebem os números prontos.
- **Integração:**
  - cria as pessoas com os helpers de `tests/integration/support/`;
  - cadastra o administrador em `private.admin` como dono do banco local;
  - semeia o cenário do funil com datas fixas no fuso de Brasília.
- **Ponta a ponta:** cria contas novas pelos helpers de `e2e/support/account.ts`. O administrador é cadastrado pelo mesmo SQL de `docs/operacao/admin.md`, rodado como dono do banco local.
- **Dados:** só fictícios, de `@teste.local`. Nada vem de homologação ou de produção.
