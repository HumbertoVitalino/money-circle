# Configuração de CI — Orçabeto

**Entradas:**
- `ci-pipeline-questions.md` (Q1–Q5, respondidas).
- `construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md`.
- `code-summary.md` das sete unidades, que descrevem como cada uma ampliou o CI e a entrega.
- `construction/build-and-test/build-and-test-summary.md`, `test-results.md` e `build-instructions.md`.
- `team.md`: feature → `develop` → `main`, as duas protegidas; testes, lint, formatação e tipos rodam no CI antes do merge.

## Ferramenta e fluxos

GitHub Actions, no repositório `HumbertoVitalino/money-circle`, público desde 2026-12-04 (Q1, B).

| Fluxo | Arquivo | Quando roda | Check que grava | Segredos |
|---|---|---|---|---|
| CI | `.github/workflows/ci.yml` | Todo pull request para `develop` ou `main` | `ci` | Nenhum de homologação ou produção; as credenciais do Supabase local são geradas no próprio job |
| Entrega | `.github/workflows/deliver.yml` | Push em `develop` (homologação) ou `main` (produção), e à mão como saída de emergência | `entrega-homologacao` ou `entrega-producao` | Os do ambiente do GitHub com o mesmo nome; cada um só é liberado para a sua branch |
| Conferência do Auth | `.github/workflows/auth-config.yml` | Toda segunda-feira às 09:00 UTC, e à mão | Execução verde ou vermelha | Os dos ambientes `producao` e `homologacao` |

```mermaid
flowchart LR
    Feature["Branch de feature"] -->|pull request| CI["ci.yml: audit, verify,<br/>gitleaks, pacote do navegador"]
    CI -->|check ci verde| Dev["merge em develop"]
    Dev --> DelH["deliver.yml em homologação:<br/>migrar, publicar, conferir"]
    DelH -->|entrega-homologacao verde| PR2["pull request develop para main"]
    PR2 -->|ci e entrega-homologacao verdes| Main["merge em main"]
    Main --> DelP["deliver.yml em produção:<br/>migrar, publicar, conferir"]
```

<!-- Text fallback: a branch de feature abre um pull request; o ci.yml roda a auditoria de dependências, o npm run verify, o gitleaks e a conferência do pacote do navegador; com o check ci verde, o merge em develop é permitido; o deliver.yml publica em homologação e grava entrega-homologacao; o pull request de develop para main só faz merge com ci e entrega-homologacao verdes; o merge em main publica em produção pelo mesmo deliver.yml. -->

## `ci.yml`, passo a passo

| # | Passo | O que faz |
|---|---|---|
| 1 | `actions/checkout@v4` | Histórico completo (`fetch-depth: 0`), para o gitleaks |
| 2 | `actions/setup-node@v4` | Node.js 24, com cache do npm |
| 3 | `npm ci` | Instala exatamente o `package-lock.json` |
| 4 | **Novo:** auditoria de dependências | `npm audit --omit=dev --audit-level=high` (Q2, A). Hoje: 0 vulnerabilidades em produção |
| 5 | Supabase local | `npm run db:start`: Docker do executor, migrações do zero, `.env.local` e senha do `app_server` |
| 6 | Navegador | `npx playwright install --with-deps chromium` |
| 7 | `npm run verify` | As 7 etapas: tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura ≥ 80% |
| 8 | gitleaks | Segredos no diff e no histórico novo; só os 8 achados de teste revisados em `.gitleaksignore` ficam de fora |
| 9 | Pacote do navegador | Nenhum nome de variável privada em `.next/static` |
| 10 | **Novo:** relatórios em falha | Só se algo falhou: `playwright-report/`, `test-results/` e `coverage/` como artefato `ci-reports-<execução>`, por 7 dias (Q4, A) |
| 11 | Desligar o Supabase | Sempre, mesmo depois de falha |

**Outros controles:**
- **Concorrência:** um pull request atualizado cancela a execução anterior dele (`cancel-in-progress`).
- **Tempo:** o job tem limite de 45 minutos. No GitHub, a execução verde levou 11 min 47 s.
- **Permissões:** `contents: read`.

## Mudanças desta etapa

| Arquivo | Mudança | Resposta |
|---|---|---|
| `.github/workflows/ci.yml` | Passo de auditoria das dependências de produção, bloqueando altas e críticas | Q2, A |
| `.github/workflows/ci.yml` | Artefato com os relatórios quando o job falha, guardado por 7 dias | Q4, A |
| `.gitattributes` (novo) | `* text=auto eol=lf`, e imagens, fontes e `.zip` como binários. Nenhum arquivo do repositório estava gravado com CRLF, então nada precisou ser regravado | Q3, A |
| Repositório no GitHub | Visibilidade pública | Q1, B |
| Proteção de `develop` e `main` | Pull request obrigatório, checks obrigatórios, também para a administradora, sem force push e sem apagar; detalhes em `quality-gates.md` | Q1, B |
| `develop` no GitHub | Criada a partir de `main` (`5205317`) | Q5, A |
| `.gitleaksignore` (novo) | As 8 impressões digitais de valores falsos de teste, revisadas na 2ª execução | Q5, A (acompanhar o CI até verde) |
| 7 arquivos `e2e/u*/a11y*.spec.ts` e 2 de `e2e/u3/` | Fim de duas corridas de tempo vistas só no executor do GitHub | Q5, A |

**Antes de tornar o repositório público, conferi:**
- Os commits usam o email `noreply` do GitHub.
- Nenhum `.env` nem chave real aparece no histórico; só marcadores como `<token>`.
- O email pessoal não aparece em nenhum arquivo rastreado.

## Primeira execução no GitHub (Q5, A)

**Commits na branch `feature/walking-skeleton-and-categories`:**
- `0279722` feat(app): a cobertura ponta a ponta da U7 e as correções do Build and Test;
- `760e19b` ci: a auditoria, os relatórios e o `.gitattributes`;
- `acc91ea` chore(aidlc): o registro do AI-DLC.

**Pull request:** [#1](https://github.com/HumbertoVitalino/money-circle/pull/1), desta branch para `develop`.

**Ficaram de fora do commit:**
- `scripts/seed-demo.mjs`, `Orçabeto.zip` e `.claude/settings.json.graphify-bak`, que são seus;
- as mudanças do graphify em `.claude/CLAUDE.md` e `.claude/settings.json`.

**Execuções do CI no pull request #1:**

| Execução | Commit | Resultado | O que aconteceu |
|---|---|---|---|
| [47338213435](https://github.com/HumbertoVitalino/money-circle/actions/runs/47338213435) | `acc91ea` | Falhou | 3 testes de ponta a ponta com corrida de tempo: o saldo da U5 nas opções do seletor e o `<title>` reescrito antes do axe. Unidade e integração passaram |
| [47341173641](https://github.com/HumbertoVitalino/money-circle/actions/runs/47341173641) | `40d6282` | Falhou | `npm run verify` verde. O gitleaks apontou 8 valores falsos de teste (senhas do Supabase local, segredo HMAC de teste, tokens PKCE inventados) |
| [47343156590](https://github.com/HumbertoVitalino/money-circle/actions/runs/47343156590) | `c49c5bd` | **Passou** | Todos os passos verdes, em 11 min 47 s |

**Correções que entraram no pull request:**
- `40d6282` test(e2e): as opções do seletor conferem o nome no início do texto, e cada helper do axe espera um título não vazio antes de analisar. Nenhuma conferência ficou mais fraca.
- `c49c5bd` ci: `.gitleaksignore` com as 8 impressões digitais exatas (commit:arquivo:regra:linha), revisadas uma a uma. Qualquer achado novo continua bloqueando.

**Execução verde (47343156590):**

| Etapa | Resultado |
|---|---|
| Auditoria de dependências de produção | 0 altas ou críticas |
| Tipos, lint, formatação | OK (12,9 s, 12,1 s, 7,2 s) |
| Unidade | 1.024/1.024 em 125 arquivos (43,1 s) |
| Integração | 457/457 em 48 arquivos (124,3 s) |
| Ponta a ponta | 56/56 no Chromium (206,9 s) |
| Cobertura | 88,18% de linhas (4.283/4.857), piso de 80% (156,0 s) |
| gitleaks | "no leaks found" |
| Pacote do navegador | Nenhum nome de variável privada |

O check `ci` do pull request #1 está verde. O merge é decisão sua.

## O que falta para a entrega funcionar (B1, com você)

O `deliver.yml` e o `auth-config.yml` já existem, mas dependem do que só você pode criar. O passo a passo está em `docs/operacao/ambientes.md` e `docs/operacao/segredos.md`.

1. **Projetos Supabase:** homologação e produção, os dois em `sa-east-1`.
2. **Projeto Vercel:** funções em `gru1`, com a publicação automática desligada.
3. **Ambientes `homologacao` e `producao` no GitHub:**
   - segredos `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` e `HEALTH_CHECK_TOKEN`;
   - segredo `E2E_TEST_PASSWORD`, só em homologação;
   - variáveis `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST`, `APP_ORIGIN` e `E2E_TEST_EMAIL`.
4. **Provedor de SMTP** e o Google configurados no Auth de cada ambiente.

Até lá, o merge do pull request #1 em `develop` dispara o `deliver.yml`, que para no primeiro passo. Não publica nada nem quebra nada. Como `main` exige `entrega-homologacao`, nenhum merge em `main` passa antes da primeira entrega verde em homologação.

## Volta atrás

- **Mudança no CI que deu errado:** reverter o commit por um pull request, que passa pelo próprio CI.
- **Proteção das branches:** em Settings → Branches, ou pela mesma chamada `gh api` com outros valores.
- **Visibilidade:** volta a privada em Settings → General. A proteção de branches deixa de valer no plano gratuito, e o que já ficou público pode ter sido copiado.
