# Evidências da Descoberta de Práticas

Projeto brownfield, escopo `feature`, profundidade Standard, estratégia de testes Standard. É uma nova rodada: a base é o que já foi afirmado em `aidlc/spaces/default/memory/team.md` (2026-11-27, intenção `261127-finance-organizer`) e `aidlc/spaces/default/memory/project.md`. Os colaboradores estão desligados neste escopo: o rascunho e a integração final são só do líder (`aidlc-pipeline-deploy-agent`), sem contribuições de apoio. Rascunho e integração feitos em 2026-12-06 sobre o commit `51408f3` (branch `docs/operational-context`, igual ao `origin/develop` mais o PR #5), depois da entrevista em `practices-discovery-questions.md`.

## Decisões da entrevista

| Pergunta | Resposta | Efeito em `team-practices.md` |
| --- | --- | --- |
| Q1. Construir primeiro uma fatia fina nesta frente? | **A**: sim; a fatia fina é a renda informada no perfil chegando à Divisão de um organizador compartilhado, publicada em homologação | `## Walking Skeleton`: a prática passa a valer para mudanças no produto existente, e a fatia fina desta intenção fica registrada como decidida, dentro da fatia 1 ("Núcleo"). |
| Q2. Como o trabalho de uma fatia chega a `develop`? | **A**: uma branch por fatia; a fatia fina entra primeiro num pull request próprio, para ser conferida em homologação, e o resto da fatia num segundo pull request; merge commit, como hoje | `## Way of Working`: o item da Construção diz isso; `Integration branch` continua `develop`. Para as fatias sem fatia fina, o item diz "um pull request ao fim da fatia", leitura direta de "uma branch por fatia". |
| Q3. Como trocar a renda por vínculo pela renda da pessoa no banco? | **A**: direto, numa entrega; a migração descarta as rendas e receitas e troca a estrutura, igual nos dois ambientes (produção não tem dados) | `## Deployment`: exceção declarada à regra das duas entregas, só para essa troca (Ideação D-17); a regra continua valendo para o resto. |
| Q4. Os acréscimos da primeira entrega entram como práticas do time? | **A**: sim, todos | Mantidos: prefixos de branch e Conventional Commits, migrações só para a frente, voltar atrás pela Vercel, backup antes de promover migração, caminho de uma variável nova, testes de equivalência TS/SQL com dublês atualizados, esqueleto dos módulos. |

Já definido e não perguntado de novo: nada vai para produção antes do fim da fatia 4 (Ideação D-07, D-21); refletido em `## Deployment`.

Confirmação do resumo consolidado: **Looks correct**. Nenhuma restrição rígida nova foi declarada; `discovered-rules.md` fica com `None.` nas duas seções.

## O que foi inspecionado

### Base de conhecimento do código (varredura completa publicada hoje)

| Artefato | Caminho | O que serviu |
| --- | --- | --- |
| `code-structure` | `aidlc/spaces/default/codekb/money-circle/code-structure.md` | esqueleto dos módulos (`domain/`, `application/`, `infrastructure/`, `contracts/`), padrões recorrentes (`Result`, injeção de dependências, cabeçalhos com rastreio), nomes |
| `technology-stack` | `aidlc/spaces/default/codekb/money-circle/technology-stack.md` | Node 24, TypeScript `strict`, Vitest com cobertura v8, Playwright, ESLint 9, Prettier 3, Vercel `gru1`, Supabase `sa-east-1`, lista de variáveis de ambiente |
| `dependencies` | `aidlc/spaces/default/codekb/money-circle/dependencies.md` | auditoria de dependências de produção no CI, regra de ESLint sobre o acesso ao banco, ordem das reações a eventos |
| `code-quality-assessment` | `aidlc/spaces/default/codekb/money-circle/code-quality-assessment.md` | camadas e quantidade de testes, piso de 80%, CI/CD, modelo de PR, dívida (regras em TS e SQL, dublês em memória) e riscos desta intenção (migração sobre dados reais de homologação, nova versão dos textos legais) |
| `architecture` | `aidlc/spaces/default/codekb/money-circle/architecture.md` | publicação só pelo GitHub Actions (migrar antes de publicar, `--environment` explícito, conferência depois), segurança no banco por RLS |
| `business-overview` | `aidlc/spaces/default/codekb/money-circle/business-overview.md` | primeira entrega (U1 a U7) publicada em homologação desde 2026-12-05, produção ainda pendente; lacunas desta intenção |

### Repositório e GitHub

- `git log --oneline --graph --all` (últimos 40 commits) e `git branch -a -vv`: `origin/main` continua no commit inicial `5205317`; `origin/develop` recebeu a primeira entrega e três correções. Mensagens no formato Conventional Commits (`feat(app):`, `fix(security):`, `ci:`, `docs:`, `test(e2e):`, `chore(aidlc):`). Branches com prefixo `feature/`, `fix/`, `docs/`.
- `gh pr list --state all`: PRs #1 a #5, todos para `develop`, todos integrados com merge commit ("Merge pull request #N"). As unidades U1 a U7 entraram por uma única branch, `feature/walking-skeleton-and-categories`, em dois PRs (#1 "Orçabeto MVP: units U1 to U7" e #2). Nenhum PR de `develop` para `main` até agora.
- `gh api .../branches/{develop,main}/protection`: as duas exigem pull request e valem para administradores; `develop` exige a verificação `ci`; `main` exige `ci` e `entrega-homologacao`. O repositório permite merge commit, squash e rebase.
- Registro de auditoria da intenção anterior (`aidlc/spaces/default/intents/261127-finance-organizer/audit/`): nenhum evento `WORKTREE_CREATED` ou `WORKTREE_MERGED`; a Construção rodou em série, sem worktree de Bolt.
- `.github/workflows/ci.yml`: em todo PR para `develop` e `main`; `npm ci`, `npm audit --omit=dev --audit-level=high`, Supabase local, `npm run verify` (tipos, lint, formatação, unidade, integração, ponta a ponta, cobertura de 80%), gitleaks e conferência de que nenhuma variável privada aparece no pacote do navegador.
- `.github/workflows/deliver.yml`: em push para `develop` (ambiente `homologacao`) e `main` (`producao`); migrar -> publicar -> conferir; ponta a ponta com a conta fixa e Lighthouse só em homologação; status `entrega-homologacao` / `entrega-producao`.
- `.github/workflows/auth-config.yml`: conferência semanal do Auth, agendada a partir de `main`.
- `.github/pull_request_template.md`: CI verde, migração compatível com o código anterior, RLS ligada e forçada em tabela nova; backup do dia em PR de `develop` para `main` com migração.
- `vitest.config.ts` (`thresholds.lines: 80`), `tsconfig.json` (`strict`, `noUncheckedIndexedAccess`), `package.json` (scripts `verify`, `lint --max-warnings=0`, `format:check`, `test:*`, `db:*`), `.prettierrc`, `eslint.config.mjs`.

### Documentos de operação e conhecimento do time

- `docs/operacao/ambientes.md` (seção 8, estado em 2026-12-05): homologação completa (12 migrações, Auth ok, conta de teste, primeira entrega completa verde); produção pendente (projeto Supabase, variáveis, domínio, cliente Google publicado); `orcabeto.vercel.app` aponta para uma publicação quebrada feita por engano como produção.
- `docs/operacao/liberacao.md`: lista de verificação do PR de `develop` para `main`.
- `docs/operacao/volta-atras.md`: volta do código pela Vercel; migrações não são desfeitas, só corrigidas por migração nova; toda migração funciona com a publicação anterior.
- `aidlc/spaces/default/intents/261127-finance-organizer/construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md`, seção "Migrações compatíveis": a tabela de como fazer cada tipo de mudança de schema.
- `aidlc/spaces/default/knowledge/aidlc-shared/operacao-e-entrega.md`: fluxo de entrega, checklist de funcionalidade nova, armadilhas já encontradas.

### Registro desta intenção

- `aidlc/spaces/default/intents/261206-account-income-evolution/aidlc-state.md`: escopo `feature` (que liga a fatia fina, `skeleton: on`), Construção em série e por unidade, colaboradores desligados.
- `ideation/approval-handoff/initiative-brief.md` e `ideation/feasibility/constraint-register.md`: quatro fatias; cada uma vai para homologação e é usada por você e por quem testa antes da próxima (Q4); a produção recebe as quatro juntas no fim (C-O3), depois da nova política aceita por todas as contas (C-R2); as rendas e receitas de homologação serão descartadas (C-D1); frente de correções fora deste escopo.

## Conferência de cada seção de `team.md`

| Seção | Resultado | Evidência e o que mudou |
| --- | --- | --- |
| Way of Working | **confirmada, com desvio corrigido** | Confirmado: `develop` e `main` protegidas, tudo por PR, CI obrigatório, fluxo feature -> `develop` -> `main`, idioma inglês no código. Acrescentado o que a evidência mostra e o texto não dizia: as verificações exigidas em cada branch, os prefixos de branch, o merge commit sem squash (afirmados em Q4 e Q2). **Desvio**: "cada Bolt parte de `develop` e é integrado em `develop`" não aconteceu (nenhum worktree; uma branch para as sete unidades) e não funcionaria com `develop` protegida; substituído pela decisão de Q2 (uma branch por fatia, fatia fina num PR próprio e o resto num segundo PR, merge commit). `Integration branch` mantida em `develop`. |
| Walking Skeleton | **atualizada** | O texto descrevia a fatia fina da primeira entrega, que já foi feita e aprovada (PR #1, primeira entrega de homologação verde em 2026-12-05). O escopo `feature` mantém a fatia fina ligada; a prática foi reescrita para mudanças sobre o produto existente e a fatia fina desta intenção foi decidida em Q1. |
| Testing Posture | **confirmada** | `test-after` confirmado pelo histórico (testes de cada camada ao lado do código e por unidade); piso de 80% em `vitest.config.ts` e no `npm run verify`, bloqueando no CI. Acrescentadas as camadas que existem de fato (unidade, componentes, integração com RLS, ponta a ponta), a conferência ponta a ponta em homologação e a manutenção dos testes de equivalência e dos dublês (afirmada em Q4). `Methodology` e `Ordering` sem mudança. |
| Deployment | **confirmada, com lacunas preenchidas e uma exceção** | Confirmado: Vercel + Supabase, homologação em `develop` e produção em `main`, publicação automática no merge, banco em `sa-east-1`. Acrescentado o que a primeira entrega estabeleceu e o texto não dizia (afirmado em Q4): só o `deliver.yml` publica; migrações só para a frente e compatíveis com a publicação anterior; volta atrás pela Vercel; backup antes de promover migração; caminho de uma variável nova; `develop` pode acumular entregas antes da promoção. Acrescentados: nada em produção antes do fim da fatia 4 (Ideação D-07, D-21) e a exceção de Q3 para a troca da renda. Fato de estado, não prática: a produção ainda não foi publicada. |
| Code Style | **confirmada** | Prettier, ESLint, TypeScript `strict`, idioma, nomes, BRL e npm conferem com os arquivos de configuração. Acrescentados os detalhes que a configuração já impõe (`--max-warnings=0`, `noUncheckedIndexedAccess`, LF), o formato Conventional Commits visto no histórico e o esqueleto dos módulos de domínio (afirmados em Q4). |

`project.md`: as cinco regras afirmadas (São Paulo, RLS em toda tabela, centavos ou decimal exato, sem ponto flutuante, sem segredos) continuam respeitadas pelo código conforme a base de conhecimento; não foram repetidas em `discovered-rules.md`.

## Incertezas que continuam

As quatro questões abertas do rascunho (fatia fina, integração das unidades, promoção com fatias acumuladas, migração da renda) foram decididas na entrevista (Q1 a Q3 e o "já definido" sobre a fatia 4). Ficam registrados, sem pedir prática nova:

- **Conferência semanal do Auth**: o `auth-config.yml` é agendado a partir de `main`, que ainda não tem os fluxos; até a primeira promoção (fim da fatia 4), a conferência semanal não roda sozinha (só no merge em `develop` e à mão).
- **Volta atrás em homologação depois da troca da renda**: como a exceção de Q3 remove a estrutura antiga numa entrega só, voltar o código de homologação para uma publicação anterior a essa migração deixa de funcionar ali; a correção passa a ser só para a frente. Consequência da decisão, não prática nova.
- **Correção urgente em produção antes da fatia 4**: não há sinalizador de funcionalidade nem branch de liberação. Com a decisão de nada ir para produção antes do fim da fatia 4, o caso não se coloca nesta intenção; se aparecer, pede uma decisão própria.
- **Fatias sem fatia fina**: Q2 descreve os dois pull requests da fatia que traz a fatia fina; para as fatias 2 a 4, "um pull request ao fim da fatia" é a leitura direta de "uma branch por fatia", não uma escolha feita à parte.
- **Nova versão dos textos legais** (fatia 4): toda conta, inclusive a de teste, volta para "Antes de começar"; a conferência de homologação falha até a conta de teste aceitar de novo. Já está no conhecimento do time.
