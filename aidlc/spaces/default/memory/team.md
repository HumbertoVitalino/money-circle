# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

Trabalhamos com duas branches de longa duração, ambas protegidas: `develop` e `main`. Todo trabalho nasce em uma branch curta de funcionalidade ou tarefa, criada a partir de `develop`, e segue o fluxo feature/tarefa -> `develop` -> `main` (um GitFlow simplificado, sem branches `release/*` nem `hotfix/*`).

- **Integration branch**: develop
- Ninguém faz commit direto em `develop` nem em `main`: as duas são protegidas no GitHub (pull request obrigatório, regra valendo também para administradores), e toda mudança entra por pull request. Em `develop` o merge exige a verificação `ci`; em `main`, exige `ci` e `entrega-homologacao`.
- As branches curtas usam um prefixo pelo tipo de mudança: `feature/` para funcionalidade, `fix/` para correção, `docs/` para documentação (por exemplo `feature/walking-skeleton-and-categories`, `fix/csp-google-sign-in`, `docs/operational-context`).
- Os pull requests entram em `develop` com merge commit (sem squash), preservando os commits da branch no histórico.
- Na Construção, cada fatia do escopo tem a sua própria branch curta, criada a partir de `develop`, que é o ponto de integração das unidades da fatia. Na fatia que traz a fatia fina, ela entra primeiro em `develop` num pull request próprio, para ser publicada e conferida em homologação; o resto da fatia segue na mesma branch e entra num segundo pull request. As demais fatias entram em `develop` por pull request ao fim da fatia. Sempre com o CI verde e com merge commit. A integração local de um Bolt direto em `develop` não é usada, porque `develop` protegida só recebe pull requests.
- `develop` é promovida para `main` por um pull request de `develop` em `main`; esse merge é a liberação para produção (ver `## Deployment`).
- O merge é sempre feito por você.
- Código, identificadores, comentários e mensagens de commit são escritos em inglês; a interface do produto é em português do Brasil.
- O projeto é solo: não há revisão de código por outra pessoa, então a proteção das branches e o CI fazem o papel de revisão automatizada. Quem testa em homologação opina sobre o produto, não sobre o código.

## Walking Skeleton

Construímos primeiro uma fatia fina de ponta a ponta, antes das funcionalidades, também quando a mudança é sobre o produto que já existe.

- Em cada intenção, a primeira unidade é a menor fatia integrada que prova que a mudança se conecta de ponta a ponta no produto existente: banco (migração com Row Level Security em toda tabela nova), servidor, tela e publicação em homologação, com os dados na região de São Paulo.
- A fatia só é dada como pronta depois de passar pelo CI, pela entrega de homologação (`entrega-homologacao` verde) e pela sua verificação e aprovação; só então entram as demais unidades.
- Nesta intenção, a fatia fina fica dentro da fatia 1 ("Núcleo") do escopo e é a renda informada no perfil da pessoa chegando à Divisão de um organizador compartilhado, publicada em homologação.
- A fatia fina da primeira entrega (entrar com email, registrar um gasto e vê-lo na lista, sem o login com Google) já foi construída e aprovada; ela continua sendo a base que toda mudança precisa manter funcionando.

## Testing Posture

Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.

- **Methodology**: test-after
- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).
- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.
- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.
- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.
- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.
- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.
- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.
- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.
- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`).

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

Publicamos na Vercel com banco no Supabase, em planos gratuitos até validar o produto, com dois ambientes ligados às duas branches protegidas.

- **Homologação**: cada merge em `develop` publica automaticamente no ambiente de homologação, que tem o seu próprio projeto Supabase e um endereço fixo (`orcabeto-homologacao.vercel.app`).
- **Produção**: cada merge de `develop` em `main` publica automaticamente em produção, que usa outro projeto Supabase. Esse merge é a sua aprovação deliberada para produção; não há uma promoção manual separada depois dele. Antes dele, você confere a lista de `docs/operacao/liberacao.md` no pull request.
- `develop` pode acumular várias entregas já publicadas em homologação antes de uma promoção para `main`; a promoção leva tudo o que está em `develop` de uma vez.
- Nesta intenção, nada vai para produção antes do fim da fatia 4: cada fatia é publicada e usada em homologação, e a produção recebe as quatro fatias juntas no fim, com tudo o que estiver em `develop` (Ideação D-07, D-21).
- Quem publica é só o fluxo `.github/workflows/deliver.yml`, em três partes: migrar (projeto ativo, conferência da configuração do Auth, `supabase db push`), publicar (Vercel pela CLI, sempre com `--environment` explícito) e conferir (saúde, email, textos legais, Google, ponta a ponta e Lighthouse em homologação). A Vercel não é ligada ao Git.
- As migrações só vão para a frente: uma migração com defeito é corrigida por uma migração nova, nunca editada nem apagada depois de aplicada. Toda migração precisa funcionar também com o código da publicação anterior (coluna removida ou renomeada em duas entregas; restrição nova só depois de corrigir os dados).
- **Exceção declarada a essa regra**: a troca da renda por vínculo pela renda da pessoa, nesta intenção, é feita direto, numa entrega só. A migração descarta as rendas e receitas (Ideação D-17) e troca a estrutura, e vale igual nos dois ambientes, porque a produção nunca foi publicada e não tem dados. Todo o resto continua seguindo a regra das duas entregas.
- Voltar atrás é voltar o código pela Vercel (Instant Rollback ou Promote da publicação anterior) e corrigir pelo fluxo normal; dados perdidos em produção voltam pelo backup (`docs/operacao/volta-atras.md`, `docs/operacao/backup.md`).
- Um pull request de `develop` em `main` que traz migração exige o backup de produção do dia (`scripts/backup.sh`), conforme o modelo de pull request.
- Variável de ambiente nova entra em `.env.example`, em `scripts/local-env.mjs` (se o local precisar), na seção 3 de `docs/operacao/ambientes.md` e nos passos manuais da Vercel (Preview e Production) e do GitHub.
- Os dois ambientes usam os dois projetos ativos permitidos pelo plano gratuito do Supabase.
- O banco de produção, com os dados dos usuários, fica na região de São Paulo do Supabase (`sa-east-1`), e as funções da Vercel em `gru1`, conforme as regras do projeto.

## Code Style

Seguimos a configuração de formatação e lint do próprio projeto, e o CI garante que ela é respeitada.

- **Formatação**: Prettier, configurado na raiz do repositório (`.prettierrc`: aspas duplas, vírgula final, largura 100, fim de linha LF; `.gitattributes` força LF).
- **Lint**: ESLint, configurado na raiz do repositório (`eslint.config.mjs`), sem nenhum aviso aceito (`--max-warnings=0`); uma regra própria impede acessar o banco fora dos dois caminhos permitidos.
- **Tipos**: TypeScript em modo `strict`, com `noUncheckedIndexedAccess`.
- Formatação, lint e verificação de tipos rodam no CI antes do merge; qualquer falha bloqueia o merge.
- **Idioma**: código, identificadores, comentários e mensagens de commit em inglês; textos da interface em português do Brasil.
- **Mensagens de commit**: no formato Conventional Commits, com escopo quando ajuda (`feat(app): ...`, `fix(security): ...`, `ci: ...`, `docs: ...`, `test(e2e): ...`, `chore(aidlc): ...`).
- Nomes idiomáticos de TypeScript: camelCase para variáveis e funções, PascalCase para tipos e componentes. No design system já existente, pastas de componentes ficam em PascalCase (`BalanceCard`) e assets e tokens em kebab-case (`orcabeto-mark-dark.svg`, `gold-ink`).
- Cada módulo de domínio segue o mesmo esqueleto em `src/<modulo>/`: `domain/` (funções puras que devolvem `Result`), `application/` (casos de uso com dependências injetadas), `infrastructure/` (repositórios) e `contracts/` (portas versionadas `*PortV1`). Um módulo só fala com outro pela porta.
- Valores são exibidos em BRL, formatados com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- O gerenciador de pacotes é o npm.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
