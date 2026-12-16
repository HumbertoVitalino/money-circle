# Resumo do Build and Test: página de apresentação e aviso de cookies

## Estado geral

**Quase tudo verde; uma meta sem medição (NFR3) aguarda a sua decisão.**

- O build passou, e tipos, lint e formatação estão limpos.
- Unidade + integração: 3644 de 3644, com 86,62% de linhas.
- Ponta a ponta: 124 de 124, no Chromium.
- O Lighthouse de `/` (NFR3) não é medido pelo fluxo de entrega de hoje.

Esta é a segunda execução. Ela vem depois do Loop-back 1 (o teste que dependia do ambiente) e da nova direção visual da página.

Pré-requisitos: Node e npm, Docker com o Supabase local (`npm run db:start`). Esta entrega não traz dependência, variável de ambiente nem migração nova.

## Tipos de teste

- Estratégia `Minimal`, então esta etapa não gerou instruções extras de teste. Os comandos de unidade estão em `../code-generation/unit-test-instructions.md`.
- Rodaram as três camadas do projeto:
  - **unidade e componentes:** Vitest, no Node e no jsdom;
  - **integração:** Vitest, contra o Supabase local;
  - **ponta a ponta:** Playwright, no Chromium emulando o Pixel 7, com o axe.

## Cobertura esperada

O piso do projeto é de 80% de linhas na suíte de unidade + integração (`vitest.config.ts`); o resultado foi 86,62%. Esta entrega não tem unidades, então não há piso por unidade. Nenhum limite foi alterado.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| T-COV | `vitest.config.ts` `thresholds.lines`; `team.md` › Testing Posture › Cobertura | ≥ 80% de linhas (unidade + integração) | 86,62% | `npm run test:coverage`, saída 0 (`test-results.md`) | build-and-test | Met |
| T-SUITE | `org.md` e `team.md` › Testing Posture; NFR5 | todas as suítes verdes | 3644 de 3644; 124 de 124; 85 de 85 | `test-results.md` | build-and-test | Met |
| T-CI | `team.md` › Testing Posture (o CI roda os testes antes do merge) | testes no CI antes do merge | o plano não roda CI Pipeline | `aidlc-state.md` | (nenhuma) | N/A: o plano não roda CI Pipeline |
| T-STATIC | `team.md` › Code Style | tipos, lint e formatação sem erro | os três limpos nos arquivos do repositório | `npm run typecheck`, `npm run lint`, `npm run format:check` | build-and-test | Met |
| NFR1 | `requirements.md` NFR1 | nenhum pedido a outro domínio em `/`; CSP sem mudança | nenhum pedido externo; CSP sem mudança | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) | build-and-test | Met |
| NFR2 | `requirements.md` NFR2 | 0 violações do axe em `/`, nas combinações de faixa, tela e tema | 0 violações nas 8 combinações | `e2e/landing/landing.spec.ts` (Chromium pelo Playwright) | build-and-test | Met |
| NFR3 | `requirements.md` NFR3 | Lighthouse mobile ≥ 90 nas 4 categorias, em homologação | não medido | `.github/workflows/deliver.yml` mede só páginas com sessão, e só desempenho | deployment-pipeline e deployment-execution | Unverified |
| NFR4 | `requirements.md` NFR4 | capturas só com dados fictícios | casal fictício, contas `@teste.local` | `e2e/screenshots/landing-screens.spec.ts`; `src/app/_landing/screens/*.png` | build-and-test | Met |
| NFR5 | `requirements.md` NFR5 | um teste por requisito; suíte verde; piso de 80% | sim; verde; 86,62% | as linhas T-SUITE e T-COV | build-and-test | Met |
| NFR6 | `requirements.md` NFR6 | pt-BR e BRL | pt-BR; `R$ 1.181,82` | `LandingPage.test.tsx`, `SplitSimulator.test.tsx` (jsdom); `e2e/landing/landing.spec.ts` (Chromium) | build-and-test | Met |

## Prontidão

| Aspecto | Estado |
| --- | --- |
| Build | pronto |
| Testes | prontos: todas as suítes verdes e o piso atendido |
| Publicação | depende da decisão sobre o NFR3: acrescentar um passo de Lighthouse para `/` como visitante no Deployment Pipeline e decidir o que fazer com o SEO em homologação |

## Pendências

1. **NFR3 (Lighthouse de `/`):**
   - falta um passo no `deliver.yml` que meça `/` sem sessão, nas quatro categorias, com nota mínima de 90;
   - a nota de SEO em homologação esbarra no `robots.txt`, que bloqueia tudo de propósito (FR4.4). As saídas são medir o SEO em produção ou ignorar a auditoria `is-crawlable` só em homologação.
2. **`.ux-review/`:** são arquivos seus, fora do git, e o `format:check` local os acusa. O CI só falharia se eles entrassem no commit.
