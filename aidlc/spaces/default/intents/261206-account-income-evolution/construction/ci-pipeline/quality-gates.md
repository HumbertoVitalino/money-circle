# Portões de Qualidade — Intenção 261206

**Entradas:**
- `ci-pipeline-questions.md` (Q1: A; Q2: A).
- `construction/build-and-test/build-and-test-summary.md`, com a Target Verification Matrix, e `test-results.md`.
- `team.md`: test-after, piso de 80% de linhas, Prettier, ESLint, TypeScript `strict`, `develop` e `main` protegidas.
- `project.md`: sem segredos no repositório; RLS em toda tabela; dados em São Paulo.

## Portões do pull request (`ci.yml`, check `ci`)

Rodam em todo pull request para `develop` ou `main`. Qualquer falha deixa o check `ci` vermelho e bloqueia o merge. A proteção vale também para administradores (conferido em 2026-12-11).

| # | Portão | Comando ou ação | Limite | Origem |
|---|---|---|---|---|
| 1 | Instalação reprodutível | `npm ci`, Node.js 24 | O lockfile manda | `cicd-pipeline.md` |
| 2 | Vulnerabilidades em dependências de produção | `npm audit --omit=dev --audit-level=high` | Nenhuma alta ou crítica | intenção 261127, Q2 |
| 3 | Tipos | `npx tsc --noEmit` (etapa 1 do `verify`) | Zero erros, modo `strict` | `team.md` |
| 4 | Lint | `npx eslint . --max-warnings=0` (etapa 2) | Zero erros e zero avisos | `team.md` |
| 5 | Formatação | `npx prettier --check .` (etapa 3) | Todo arquivo no formato | `team.md` |
| 6 | Unidade, componentes e integração | `npx vitest run --coverage` (etapa 4), com o Supabase local do job e todas as migrações reaplicadas | Todos verdes: RLS, não membro, privilégios, concorrência, migração sobre dados existentes e as metas de p95 da Target Verification Matrix | Testing Contract de U1 a U7; NFR1.x, NFR2.x, NFR3.x |
| 7 | Cobertura | a mesma execução da etapa 4 | **≥ 80% de linhas** (`vitest.config.ts`); nunca reduzido para passar. Medido em 2026-12-11: 86,55% | NFR8.1, NFR8.4, `team.md` |
| 8 | Ponta a ponta e acessibilidade | `npx playwright test` (etapa 5), Chromium contra `next build` + `next start` | Todos verdes, inclusive axe WCAG 2.1 AA nos temas claro e escuro e as telas utilizáveis em até 3 s com 4G simulado | NFR6.1 a NFR6.9; NFR1.61, NFR1.69 |
| 9 | Desempenho na tela | `node scripts/lighthouse-dashboard.mjs` (etapa 6) | LCP do painel e da fatura ≤ 3.000 ms (mediana de 3) | NFR1.40, NFR1.52, NFR1.70 |
| 10 | Segredos | `gitleaks/gitleaks-action@v2` com `.gitleaks.toml` | Nenhum achado. Exceções: os achados revisados em `.gitleaksignore` e os UUIDs em arquivos de teste (Q2) | `project.md` |
| 11 | Variáveis privadas fora do navegador | `grep` dos nomes privados em `.next/static` | Nenhum nome encontrado | `project.md` |

## Portões da promoção para `main`

| Portão | Onde | Limite |
|---|---|---|
| `ci` verde no pull request de `develop` em `main` | `ci.yml` | Os 11 portões acima |
| `entrega-homologacao` verde | `deliver.yml`, depois do merge em `develop` | A homologação publicada passa na conferência (saúde, email, textos legais, Google, semente, ponta a ponta e Lighthouse) |
| A lista de `docs/operacao/liberacao.md` conferida | Modelo do pull request | Nesta intenção, a lista inclui a sua revisão da política 2026-12-v2 e o backup do dia, porque há migrações |

## Sinais de revisão dos portões

| Sinal | Limite | O que fazer | Origem |
|---|---|---|---|
| Duração do job `ci` num pull request verde | > 38 min (o job tem 45 min) | Dividir em dois jobs paralelos, mais um job final chamado `ci` | Q1 (A) |
| Uma nova linha no `.gitleaksignore` para um valor que não é UUID | Qualquer uma | Revisar à mão, como antes; a liberação do Q2 não cobre esse caso | Q2 (A) |

Nesta intenção, só um portão ficou mais permissivo: a liberação de UUIDs em arquivos de teste no gitleaks, que você escolheu no Q2. Ela é estreita, e o teste com o gitleaks 8.24.3 está em `ci-config.md`. O piso de cobertura, as metas de tempo e as regras de lint continuam como estavam.
