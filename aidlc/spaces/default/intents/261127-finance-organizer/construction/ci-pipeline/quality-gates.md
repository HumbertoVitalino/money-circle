# Portões de Qualidade — Orçabeto

**Entradas:**
- `ci-pipeline-questions.md` (Q1–Q5).
- `construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md`.
- `construction/build-and-test/build-and-test-summary.md`, `test-results.md` e `build-instructions.md`.
- `team.md`: test-after, piso de 80% de linhas, Prettier, ESLint, TypeScript `strict`, `develop` e `main` protegidas.
- `project.md`: sem segredos no repositório; RLS em toda tabela; dados em São Paulo.

## Portões do pull request (`ci.yml`, check `ci`)

Rodam em todo pull request para `develop` ou `main`. Qualquer falha deixa o check `ci` vermelho e bloqueia o merge.

| # | Portão | Comando ou ação | Limite | Origem |
|---|---|---|---|---|
| 1 | Instalação reprodutível | `npm ci`, Node.js 24 | O lockfile manda | `cicd-pipeline.md` |
| 2 | Vulnerabilidades em dependências de produção | `npm audit --omit=dev --audit-level=high` | Nenhuma alta ou crítica | Q2 (A) |
| 3 | Tipos | `npx tsc --noEmit` (etapa 1 do `verify`) | Zero erros, modo `strict` | `team.md` |
| 4 | Lint | `npx eslint . --max-warnings=0` (etapa 2) | Zero erros e zero avisos | `team.md` |
| 5 | Formatação | `npx prettier --check .` (etapa 3) | Todo arquivo no formato | `team.md` |
| 6 | Unidade e componentes | `npx vitest run --project unit` (etapa 4) | Todos verdes | Testing Contract |
| 7 | Integração com o banco | `npx vitest run --project integration` (etapa 5), contra o Supabase local do job | Todos verdes, inclusive RLS, não membro, catálogo de tabelas sem RLS e metas de tempo | NFR3.x, NFR1.x |
| 8 | Ponta a ponta | `npx playwright test` (etapa 6), Chromium contra `next build` + `next start` | Todos verdes, inclusive axe WCAG 2.1 AA | NFR8.x |
| 9 | Cobertura | `npx vitest run --coverage` (etapa 7) | **≥ 80% de linhas** (`vitest.config.ts`); nunca reduzido para passar | NFR11.1, `team.md` |
| 10 | Segredos no histórico | `gitleaks/gitleaks-action@v2` | Nenhum achado, fora os 8 valores falsos de teste revisados e listados por impressão digital em `.gitleaksignore` | `project.md`, NFR4.1 |
| 11 | Segredos no navegador | Procura os nomes das variáveis privadas em `.next/static` | Nenhum nome encontrado | NFR4.2 |

Os portões 3 a 9 são o `npm run verify`, os mesmos comandos que o Build and Test rodou e registrou em `test-results.md`. A ordem e a parada na primeira falha são de `scripts/verify.mjs` (NFR11.2, NFR11.3).

**Quando o job falha:** os relatórios do Playwright (`playwright-report/`, `test-results/`) e de cobertura (`coverage/`) ficam como artefatos do Actions por 7 dias (Q4, A). Eles só têm dados de teste.

## Portões da entrega (`deliver.yml`)

Rodam depois do merge: em `develop`, no ambiente `homologacao`; em `main`, no ambiente `producao`.

| # | Portão | Se falhar |
|---|---|---|
| 1 | Projeto Supabase ativo (não pausado) | Para; nada é publicado |
| 2 | Configuração do Auth igual à esperada (`scripts/check-auth-config.mjs`) | Para; há uma saída de emergência manual, com motivo obrigatório |
| 3 | Migrações pendentes aplicadas | Para; a publicação anterior continua no ar |
| 4 | Publicação na Vercel pela CLI | Para; a publicação anterior continua no ar |
| 5 | Conferência da URL publicada: `/api/saude`, `/api/saude/email`, `/api/saude/config`, textos legais sem sessão, retorno do Google sem código, Google do ambiente | Check `entrega-homologacao` ou `entrega-producao` vermelho |
| 6 | Só em homologação: ponta a ponta com a conta de teste e Lighthouse (LCP ≤ 3,0 s na mediana de 3, NFR1.1) | Check `entrega-homologacao` vermelho |

## Proteção das branches (aplicada no GitHub em 2026-12-04)

O repositório ficou público (Q1, B), o que libera a proteção no plano gratuito.

| Regra | `develop` | `main` |
|---|---|---|
| Pull request obrigatório | Sim, com 0 aprovações (projeto solo) | Sim, com 0 aprovações |
| Checks obrigatórios | `ci` | `ci` e `entrega-homologacao` |
| Branch atualizada antes do merge | Sim | Sim |
| Vale também para a administradora (`enforce_admins`) | Sim | Sim |
| Force push | Proibido | Proibido |
| Apagar a branch | Proibido | Proibido |

Como `entrega-homologacao` só fica verde depois de uma entrega em homologação, `main` só recebe um commit que já foi migrado, publicado e conferido em homologação. O merge de `develop` em `main` continua sendo a sua aprovação deliberada para produção (`team.md`).

## Conferências periódicas

- **`auth-config.yml`:** toda segunda-feira às 09:00 UTC, e quando você quiser, confere a configuração do Auth de produção e de homologação. Divergência aparece como execução falha.

## O que os portões não cobrem

| Lacuna | Onde fica |
|---|---|
| Metas p95 pela métrica de duração (NFR1.3, NFR1.7, NFR1.10, NFR1.12) | Consulta diária em `docs/operacao/observabilidade.md`, depois do B1 |
| Tempo até o foco do registro rápido (NFR1.2, NFR1.6) | Sem medição; questão em aberto do Build and Test |
| Backup antes de uma migração em produção | A caixa obrigatória no modelo de pull request de `develop` para `main`; o backup roda na sua máquina, nunca no CI |
| Revisão dos textos legais antes de produção (NFR7.19) | `docs/operacao/liberacao.md` |
