# Resultados dos testes: página de apresentação e aviso de cookies

Segunda execução, de 2026-12-12, depois do Loop-back 1 (correção do teste) e da nova direção visual da página (Step 18). Branch `feature/sales-landing-page`, com o Supabase local de pé.

## Build

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | passou, sem erros |
| `npm run lint` | passou, sem avisos (`--max-warnings=0`) |
| `npm run format:check` | passou nos arquivos do repositório; acusa só `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`, que são seus, estão fora do git e não foram tocados |
| `npm run build` | passou (`✓ Compiled successfully`); rotas novas: `/icon.svg`, `/opengraph-image`, `/robots.txt` e `/sitemap.xml` |

## Testes

| Comando | Onde roda | Total | Passaram | Falharam | Pulados | Saída |
| --- | --- | --- | --- | --- | --- | --- |
| Comando de unidade e componentes de `unit-test-instructions.md` (11 arquivos) | Node e jsdom | 85 | 85 | 0 | 0 | 0 |
| `npm run test:coverage` (unidade + integração, a suíte inteira) | Node, jsdom e Supabase local | 3644 | 3644 | 0 | 0 | 0 |
| `npx playwright test` (a ponta a ponta inteira, incluindo `e2e/landing/`) | Chromium pelo Playwright, Pixel 7 | 124 | 124 | 0 | 0 | 0 |

- **Os 12 testes de `e2e/landing/`** estão entre os 124 da ponta a ponta. Eles cobrem:
  - a página para o visitante e o redirecionamento de quem tem sessão;
  - o simulador funcionando no navegador;
  - nenhum pedido a outro domínio;
  - o axe nas 8 combinações;
  - as larguras de 360, 1280 e 1920 px;
  - os metadados, o `robots.txt` e o `sitemap.xml`;
  - o aviso de cookies.
- **Os specs que já existiam** passaram com o `storageState` de consentimento, incluindo o `e2e/u7-benefits/legal.spec.ts` alterado.

## Cobertura

`npm run test:coverage`, com o provedor e os limites de `vitest.config.ts` (nenhum limite foi alterado). Saída 0.

| Métrica | Cobertura | Piso |
| --- | --- | --- |
| Lines | 86,62% (8484/9794) | 80%: atendido |
| Statements | 84,06% (9586/11403) | (sem piso) |
| Functions | 83,62% (2886/3451) | (sem piso) |
| Branches | 79,76% (6427/8057) | (sem piso) |

## Matriz de metas (final)

A mesma matriz está em `build-and-test-summary.md`.

| Meta | Fonte | Esperado | Obtido | Evidência | Etapa responsável | Veredito |
| --- | --- | --- | --- | --- | --- | --- |
| T-COV | `vitest.config.ts` `thresholds.lines`; `team.md` › Testing Posture › Cobertura | ≥ 80% de linhas (unidade + integração) | 86,62% | `npm run test:coverage`, saída 0 | build-and-test | Met |
| T-SUITE | `org.md` e `team.md` › Testing Posture; NFR5 | todas as suítes verdes | 3644 de 3644; 124 de 124; 85 de 85 | as três execuções acima | build-and-test | Met |
| T-CI | `team.md` › Testing Posture (o CI roda os testes antes do merge) | testes no CI antes do merge | o plano não roda a etapa CI Pipeline | `aidlc-state.md` (ci-pipeline SKIP) | (nenhuma) | N/A: o plano não roda CI Pipeline |
| T-STATIC | `team.md` › Code Style | tipos, lint e formatação sem erro | os três limpos nos arquivos do repositório | `npm run typecheck`, `npm run lint`, `npm run format:check` | build-and-test | Met |
| NFR1 | `requirements.md` NFR1 | nenhum pedido a outro domínio em `/`; CSP sem mudança | nenhum pedido externo, digitando no simulador e rolando a página; `security-headers.ts` sem mudança | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) | build-and-test | Met |
| NFR2 | `requirements.md` NFR2 | 0 violações do axe em `/`, com a faixa aberta e fechada, no celular e no computador | 0 violações nas 8 combinações (temas claro e escuro) | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) | build-and-test | Met |
| NFR3 | `requirements.md` NFR3 | Lighthouse mobile ≥ 90 nas 4 categorias, em homologação | não medido | `.github/workflows/deliver.yml` mede só `/painel` e a fatura, com sessão, e só desempenho | deployment-pipeline (acrescentar o passo); deployment-execution (rodar em homologação) | Unverified |
| NFR4 | `requirements.md` NFR4 | capturas só com dados fictícios | casal "Ana Exemplo" e "Bruno Exemplo", contas `@teste.local`; o simulador abre com valores fictícios | `e2e/screenshots/landing-screens.spec.ts`; `src/app/_landing/screens/*.png` | build-and-test | Met |
| NFR5 | `requirements.md` NFR5 | um teste por requisito; suíte verde; piso de 80% | sim; verde; 86,62% | as linhas T-SUITE e T-COV; `../code-generation/traceability.json` | build-and-test | Met |
| NFR6 | `requirements.md` NFR6 | pt-BR e BRL | pt-BR; `R$ 1.181,82` | `LandingPage.test.tsx` e `SplitSimulator.test.tsx` (jsdom); `e2e/landing/landing.spec.ts` (Chromium) | build-and-test | Met |

## Registro de falhas

### Falha 1 (2026-12-11T23:40Z): resolvida

Era o teste que dependia do ambiente em `src/app/_landing/root-destination.test.ts`. Foi corrigido no Step 17 do plano (Loop-back 1 abaixo), e a suíte inteira passa.

### Falha 2 (2026-12-12): NFR3 sem medição

- **Diagnóstico:** nada mede o Lighthouse de `/` como visitante.
  - O passo de Lighthouse da entrega mede `/painel` e a fatura com o cookie da conta de teste, e só desempenho com LCP. Com sessão, `/` redireciona para `/painel`.
  - Além disso, o `robots.txt` de homologação bloqueia tudo (FR4.4), o que reprova a auditoria `is-crawlable`. A nota 90 de SEO em homologação não é alcançável sem medir o SEO em produção ou ignorar essa auditoria lá.
- **Etapa da causa:** não é o código. É a medição no fluxo de entrega, o `deliver.yml`, que pertence ao Deployment Pipeline. Ela também depende da sua decisão sobre o SEO em homologação.
- **Correção na geração de código:** nenhuma. Não há o que mudar no código para medir isso. Uma medição local também exigiria baixar o Lighthouse, que o plano não prevê.
- **Estado:** você escolheu "Accept failure" (2026-12-12). A meta fica `Unverified` e passa para o Deployment Pipeline, que acrescenta a medição de `/` como visitante e trata do SEO em homologação.

## Loop-Back Log

### Loop-back 1 — 2026-12-12T00:05:00Z

- **Diagnosis:** `src/app/_landing/root-destination.test.ts` › "is undefined when APP_ORIGIN is missing or empty" falha na suíte completa. `siteOrigin(value = process.env.APP_ORIGIN)` usa a variável de ambiente como valor padrão do parâmetro; passar `undefined` aciona esse padrão, e a integração define `APP_ORIGIN=http://localhost:3000`. Com a falha, o relatório de cobertura não é gerado, e o piso de 80% fica sem medição.
- **Root-cause stage:** code-generation, na assinatura e no teste de `src/app/_landing/root-destination.ts`. Não há unidades, então é a etapa inteira.
- **Planned fix:**
  - Tirar o valor padrão do parâmetro de `siteOrigin`. Quem chama passa `process.env.APP_ORIGIN` de propósito: `layout.tsx`, `page.tsx`, `robots.ts`, `sitemap.ts` e `LandingPage.tsx`, se ele chamar.
  - Fazer os testes que dependem do ambiente usarem `vi.stubEnv`.
  - Depois, rodar de novo o comando de unidade das instruções e `npm run test:coverage`.
- **Estimated impact:** esforço de cerca de 15 minutos, mais uns 25 minutos para a suíte com cobertura. Sem custo financeiro. Risco baixo: a mudança fica restrita a uma função pura, às chamadas a ela e ao seu teste.
