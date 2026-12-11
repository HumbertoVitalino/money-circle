# Evidências — Descoberta de Práticas

**Participantes:** `aidlc-pipeline-deploy-agent` (lead), trabalhando sozinho: os colaboradores estão desligados no escopo `mvp`, então não há contribuições de qualidade, desenvolvimento ou devsecops.
**Tipo de projeto:** brownfield só no nome. Não há código de aplicação; o repositório guarda o design system `design-system/Orçabeto/` e o ferramental do shadcn.
**Linha de base de nova execução:** nenhuma. `memory/team.md` e `memory/project.md` são modelos vazios.
**Entrevista:** `practices-discovery-questions.md`, Q1 a Q9 respondidas, resumo consolidado confirmado ("Looks correct"). Onde as respostas diferem do rascunho do lead, valem as respostas.

## O que foi inspecionado

| Fonte | O que mostrou |
|---|---|
| `git log --all` | 2 commits, ambos de `humberto`, direto em `main`: `b6a07dc` "Initial commit" (2026-11-26 23:20 -0300) e `5205317` "chore: setup AI DLC for claude code" (2026-11-26 23:31 -0300) |
| `git branch -a`, `git remote -v` | Um único branch, `main`, acompanhando `origin/main` no GitHub; nenhuma tag, nenhum outro branch (ainda não existe `develop`) |
| `.gitignore` | Bloco do AI-DLC e `node_modules/`; nada de build, `.env`, `.vercel` ou Supabase ainda |
| `package.json` | Só `devDependencies: { shadcn: ^4.23.1 }`; sem `name`, `scripts`, `engines`, `private` |
| `.mcp.json` | Servidor MCP `shadcn` via `npx shadcn@latest mcp`, sem versão fixa |
| Configuração de CI/deploy | Inexistente: sem `.github/workflows/`, `vercel.json`, `supabase/`, `Dockerfile` |
| `code-structure.md` | Nenhum arquivo `.ts`/`.tsx`/`.js`/`.sql` escrito pela pessoa; convenções de nome só no design system |
| `technology-stack.md` | npm (lockfile v3); Node `>=20.18.1` exigido pelo `shadcn`; Node.js + TypeScript, Supabase e Vercel só informados pela pessoa |
| `dependencies.md` | Única dependência direta é o CLI do `shadcn`; Google Fonts por CDN com risco de LGPD |
| `code-quality-assessment.md` | Sem testes, lint, formatação, tipos ou CI; 14 itens de dívida, entre eles `shadcn@latest` sem fixação (8) e fontes do Google por CDN (10) |
| `architecture.md` | Nenhum estilo de execução ainda; arquitetura de aplicação a decidir no Application Design |
| `api-documentation.md` | Nenhuma API, rota ou integração com Supabase, Vercel ou autenticação no código; só shadcn e Google Fonts como integrações de desenvolvimento e de prévia |
| `component-inventory.md` | Nenhum componente de aplicação; só tokens, logos e componentes documentados do design system |
| `business-overview.md` | Regras de produto: português do Brasil, valores em BRL no formato `R$ 1.234,56` |
| `constraint-register.md` | C-01 a C-03 (stack), C-08 a C-10 (LGPD, controlador pessoa física, dados em São Paulo), C-13 (segurança entre membros), C-14 (projeto solo), C-15 e C-16 (planos gratuitos, backup manual), C-17 (1 a 3 meses), C-18 (BRL e português) |
| `raid-log.md` | R-01 (regra de acesso errada), R-03 (perda de dados), R-07 (sem revisão humana), premissa A-03 (funções na Vercel em São Paulo no plano gratuito) |
| `scope-document.md` | Sequência das entregas, começando por "Controle pessoal" |
| `aidlc-state.md` | Escopo `mvp`, profundidade `Standard`, estratégia de testes `Standard`, checkpoints de Construção habilitados, iteração por unidade, execução serial; etapas de Operação puladas |
| `.claude/scopes/aidlc-mvp.md` | `skeleton: on` |
| `memory/org.md` | As cinco seções usadas como padrões sugeridos no rascunho e nas opções da entrevista, não como fatos da equipe |
| `practices-discovery-questions.md` | Respostas Q1 a Q9 e a confirmação do resumo consolidado |

## O que foi inferido (antes da entrevista)

- **Way of Working:** o fluxo observado era de commits direto em `main`, compatível com o padrão *trunk-based* do `org.md`. A entrevista substituiu essa inferência (Q1).
- **Walking Skeleton:** `skeleton: on` vem do escopo; a fatia proposta derivava da primeira entrega do `scope-document.md`.
- **Testing Posture:** sem testes de onde inferir metodologia; `test-after` e o piso de 80% eram os padrões do `org.md` para `mvp`.
- **Deployment:** Vercel e Supabase são decisões anteriores da pessoa (C-02, C-03), em planos gratuitos (C-15), com dados em São Paulo (C-10); nenhuma topologia de ambientes existia.
- **Code Style:** só havia convenções observáveis no design system (PascalCase em pastas de componentes, kebab-case em assets e tokens, textos em pt-BR, BRL com `Intl.NumberFormat`). Essas convenções e o uso do npm foram mantidos em `team-practices.md` como fatos observados, sem pergunta própria.

## Decisões da entrevista

| Pergunta | Decisão | Onde entrou |
|---|---|---|
| Q1 | Resposta livre: "devemos ter uma branch develop protegida, proteger a main, e devemos ter o fluxo feature/tarefa -> develop -> main". `develop` e `main` protegidas; branches de funcionalidade ou tarefa integradas em `develop`; `develop` integrada em `main`. A branch de integração é `develop`. Substitui o *trunk-based* do rascunho e do `org.md` | `## Way of Working` (`- **Integration branch**: develop`) |
| Q2 | A: fatia fina primeiro — entrar com email, registrar um gasto e vê-lo na lista, com isolamento por RLS ativo, publicada na Vercel e com o banco em São Paulo. O login com Google fica fora da fatia (a opção B não foi escolhida) | `## Walking Skeleton` |
| Q3 | A: código, comentários e commits em inglês; interface em português | `## Way of Working`, `## Code Style` |
| Q4 | A: Prettier, ESLint e TypeScript `strict`, com o CI bloqueando o merge se falhar | `## Code Style` |
| Q5 | A: testes depois de implementar cada parte, testando em seguida | `## Testing Posture` (`- **Methodology**: test-after`) |
| Q6 | A: piso de 80% de cobertura de linhas, com o CI bloqueando o merge abaixo disso | `## Testing Posture` |
| Q7 | A: `develop` publica numa homologação com projeto Supabase próprio; `main` publica em produção com outro projeto Supabase (os dois projetos gratuitos) | `## Deployment` |
| Q8 | A: produção automática a cada merge de `develop` em `main`; esse merge é a aprovação. Substitui a promoção manual separada do padrão do `org.md` | `## Deployment` |
| Q9 | A, B, C, D ("todas"): as quatro regras inegociáveis afirmadas; a opção C gerou duas regras (uma em `## Mandated`, outra em `## Forbidden`) | `discovered-rules.md` |

### Origem das regras em `discovered-rules.md`

| Regra | Origem |
|---|---|
| ALWAYS hospedar os dados dos usuários no Brasil, na região de São Paulo | Q9-A; já declarada na Viabilidade (C-10) |
| ALWAYS isolar os dados de cada organizador por Row Level Security em toda tabela | Q9-B; descrição inicial, C-02, C-13 |
| ALWAYS guardar valores monetários em centavos inteiros ou em decimal exato | Q9-C (primeira metade) |
| NEVER usar ponto flutuante para valores monetários | Q9-C (segunda metade) |
| NEVER colocar senhas, chaves ou outros segredos no código ou no repositório | Q9-D |

Ficaram de fora por não terem sido afirmadas como regras rígidas: "só planos gratuitos até validar" (C-15, temporária), "interface em português" (requisito de produto, vai para a Análise de Requisitos; registrada como prática em `## Code Style`) e "LGPD" (ampla demais para uma regra; seus efeitos concretos viram requisitos).

## Incertezas não resolvidas (não bloqueiam)

- **Estratégia de merge:** a pessoa não disse se os pull requests para `develop` e de `develop` para `main` usam *squash*, merge comum ou *rebase*. O padrão do `org.md` (*squash* por Bolt) não foi adotado nem rejeitado; a decidir quando as regras de proteção forem configuradas. Junto disso ficam em aberto: correções urgentes em produção (*hotfix* direto de `main` ou sempre por `develop`) e a convenção de mensagens de commit (o único exemplo segue *Conventional Commits*).
- **Criação de `develop` e proteção das branches:** `develop` ainda não existe e nenhuma regra de proteção está configurada no GitHub; isso precisa ser feito antes da primeira unidade da Construção.
- **Região das funções da Vercel:** não foi conferido se o plano gratuito permite rodar as funções em São Paulo (premissa A-03). A regra de hospedagem fala dos dados dos usuários; se ela também alcança a camada de servidor, logs e provedor de email fica para a Análise de Requisitos e o Application Design.
- **Região do banco de homologação:** a regra exige São Paulo para os dados dos usuários; manter também o projeto Supabase de homologação em São Paulo é a escolha natural para paridade, mas não foi perguntado.
- **Comando de verificação do esqueleto:** qual comando demonstra a fatia de ponta a ponta (por exemplo, um teste de ponta a ponta contra a homologação) é escolhido com a pessoa na Construção.
- **Ferramentas:** executor do CI (GitHub Actions é o candidato natural, pois o remoto é o GitHub; a cota gratuita depende de o repositório ser público ou privado), framework de testes unitários (Vitest), testes de RLS (Supabase CLI com pgTAP ou testes SQL, contra um Supabase local) e testes de ponta a ponta (Playwright) seguem como candidatos do lead, a definir na etapa `ci-pipeline` e na Geração de Código.
- **Migrações e reversão:** migrações versionadas pela Supabase CLI, só para a frente e compatíveis com a versão anterior, *instant rollback* da Vercel e backup manual antes de cada migração em produção (C-16) foram sugeridos no rascunho mas não perguntados; ficam para a etapa `ci-pipeline`.
- **Versões fixas:** fixar a versão do Node (`engines` e `.nvmrc`) e a do `shadcn` no `.mcp.json` (item 8 do `code-quality-assessment.md`) não foi perguntado.
- **Workspace não commitado:** há trabalho fora do commit do carimbo (`design-system/`, `package*.json`, `.mcp.json`, `Orçabeto.zip`, `.gitignore` modificado), então o commit `5205317` não contém todo o workspace inspecionado.
- **Limites dos planos gratuitos:** região das funções, dois projetos ativos e pausa por inatividade do Supabase não foram conferidos na documentação oficial (premissa A-01).
