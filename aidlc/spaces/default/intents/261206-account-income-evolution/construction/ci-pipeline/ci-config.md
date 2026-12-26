# Configuração do CI — Intenção 261206

**Entradas:**
- `ci-pipeline-questions.md` (Q1: A; Q2: A).
- `construction/build-and-test/build-and-test-summary.md`, `test-results.md` e `build-instructions.md`.
- `construction/<unidade>/infrastructure-design/cicd-pipeline.md` das sete unidades.
- Os fluxos `.github/workflows/ci.yml`, `deliver.yml` e `auth-config.yml`, e o `scripts/verify.mjs`.

O CI foi criado na intenção 261127 e continua adequado. Esta etapa não cria um fluxo novo. Ela registra o que as unidades mudaram e aplica as duas respostas.

## Fluxos

| Fluxo | Quando roda | O que faz | Check exigido |
|---|---|---|---|
| `ci.yml` | Todo pull request para `develop` ou `main` | Instala, audita dependências, sobe o Supabase local, roda o `npm run verify`, varre segredos, confere as variáveis privadas no pacote do navegador e guarda os relatórios de uma execução que falhou | `ci` (em `develop` e `main`) |
| `deliver.yml` | Push em `develop` (homologação) e em `main` (produção) | Migra o banco (`supabase db push`), publica na Vercel pela CLI e confere a publicação: saúde, email, textos legais, Google, semente de referência, ponta a ponta e Lighthouse | `entrega-homologacao` (em `main`) |
| `auth-config.yml` | Manual | Confere a configuração do Auth dos dois projetos Supabase | — |

## O que esta intenção mudou

| Mudança | Onde | Unidade ou etapa |
|---|---|---|
| A unidade e a integração rodam numa execução só, com cobertura (`npx vitest run --coverage`), para o job caber nos 45 minutos | `scripts/verify.mjs` | U5 (PR #11) |
| Etapa 6 do `verify`: Lighthouse do painel e da fatura, para o dono e para a convidada | `scripts/verify.mjs`, `scripts/lighthouse-dashboard.mjs` | U4 e U5 |
| Semente de referência em homologação: cartão, caixinhas e VR, e o aceite da conta de teste na política 2026-12-v2 | `deliver.yml`, `scripts/seed-dashboard-reference.mjs`, `scripts/seed-reference-versions.mjs` | U4 a U7 |
| Conferência em homologação: o VR de referência entrou em `e2e/homologacao/entrega.spec.ts` | `deliver.yml` | U7 |
| Achados revisados do gitleaks, por "fingerprint" | `.gitleaksignore` | U2, U5, U6 e U7 |
| **Q2 (A):** `.gitleaks.toml` com as regras padrão mais uma liberação: só valores no formato UUID, só em arquivos de teste, só na regra `generic-api-key`. O `ci.yml` aponta para ele por `GITLEAKS_CONFIG`. | `.gitleaks.toml`, `.github/workflows/ci.yml` | Esta etapa |

### Prova da liberação do gitleaks (Q2)

Rodei o gitleaks 8.24.3, a versão que o `gitleaks-action@v2` usa no CI, num contêiner com três arquivos de exemplo:

| Arquivo | Conteúdo | Configuração padrão | `.gitleaks.toml` |
|---|---|---|---|
| `src/a.test.ts` | `const KEY = "<uuid>"` | Acusado | **Liberado** |
| `src/prod.ts` | `const KEY = "<uuid>"` | Acusado | Acusado |
| `tests/b.test.ts` | `const apiKey = "<valor parecido com chave>"` | Acusado | Acusado |

A liberação só vale quando as duas condições se cumprem ao mesmo tempo (`condition = "AND"`): o valor é um UUID **e** o arquivo é de teste.

## Q1 (A): tempo do job

- **Nada muda no job.** O limite continua em 45 minutos.
- **Sinal de revisão:** quando um pull request verde passar de **38 minutos**, o job se divide em dois jobs paralelos, mais um job final chamado `ci`, para a proteção das branches continuar igual.
- **Medidas até agora:** 30 min (fatia 4), 26 min (fatia 3), 35 min (fatia 2) e 33 min (cartão escuro).
- O sinal está em `quality-gates.md`.

## Artefatos

- Não há registro de artefatos. A Vercel compila e publica pela CLI, dentro do `deliver.yml`.
- Os relatórios de uma execução que falhou (Playwright, `test-results/`, `coverage/`) ficam 7 dias no GitHub. Eles só têm dados de teste.

## Segredos

O `ci.yml` não recebe segredo de homologação nem de produção: as credenciais do Supabase local são geradas pela CLI em cada execução. O `GITHUB_TOKEN` do gitleaks é o token automático do GitHub, só com `contents: read`.
