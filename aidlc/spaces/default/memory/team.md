# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

Trabalhamos com duas branches de longa duração, ambas protegidas: `develop` e `main`. Todo trabalho nasce em uma branch curta de funcionalidade ou tarefa, criada a partir de `develop`, e segue o fluxo feature/tarefa -> `develop` -> `main` (um GitFlow simplificado, sem branches `release/*` nem `hotfix/*`).

- **Integration branch**: develop
- Ninguém faz commit direto em `develop` nem em `main`: como as duas são protegidas, toda mudança entra por pull request no GitHub, e o CI precisa passar antes do merge.
- Branches de funcionalidade ou tarefa partem de `develop` e voltam para `develop`. Na Construção, cada Bolt segue o mesmo caminho: o worktree parte de `develop` e é integrado em `develop`.
- `develop` é promovida para `main` por um pull request de `develop` em `main`; esse merge é a liberação para produção (ver `## Deployment`).
- Código, identificadores, comentários e mensagens de commit são escritos em inglês; a interface do produto é em português do Brasil.
- O projeto é solo: não há revisão de código por outra pessoa, então a proteção das branches e o CI fazem o papel de revisão automatizada.

## Walking Skeleton

Construímos primeiro uma fatia fina de ponta a ponta, antes das funcionalidades.

- A primeira unidade é a menor fatia integrada que prova que as peças se conectam: entrar com email, registrar um gasto e vê-lo na lista, com o isolamento de dados por Row Level Security ativo, publicada na Vercel e com o banco na região de São Paulo.
- O login com Google não entra na fatia; fica para uma unidade seguinte.
- A fatia segue a primeira entrega da sequência do escopo ("Controle pessoal") e só depois dela, verificada e aprovada por você, entram as demais unidades.

## Testing Posture

Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.

- **Methodology**: test-after
- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A), em vez de TDD ou de uma cadência mista para as regras de acesso.
- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.
- **Cobertura**: piso de 80% de cobertura de linhas; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso (Q6). O piso não pode ser reduzido para fazer uma etapa passar.
- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.
- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

Publicamos na Vercel com banco no Supabase, em planos gratuitos até validar o produto, com dois ambientes ligados às duas branches protegidas.

- **Homologação**: cada merge em `develop` publica automaticamente no ambiente de homologação, que tem o seu próprio projeto Supabase.
- **Produção**: cada merge de `develop` em `main` publica automaticamente em produção, que usa outro projeto Supabase. Esse merge é a sua aprovação deliberada para produção; não há uma promoção manual separada depois dele.
- Os dois ambientes usam os dois projetos ativos permitidos pelo plano gratuito do Supabase.
- O banco de produção, com os dados dos usuários, fica na região de São Paulo do Supabase (`sa-east-1`), conforme as regras do projeto.

## Code Style

Seguimos a configuração de formatação e lint do próprio projeto, e o CI garante que ela é respeitada.

- **Formatação**: Prettier, configurado na raiz do repositório.
- **Lint**: ESLint, configurado na raiz do repositório.
- **Tipos**: TypeScript em modo `strict`.
- Formatação, lint e verificação de tipos rodam no CI antes do merge; qualquer falha bloqueia o merge.
- **Idioma**: código, identificadores, comentários e mensagens de commit em inglês; textos da interface em português do Brasil.
- Nomes idiomáticos de TypeScript: camelCase para variáveis e funções, PascalCase para tipos e componentes. No design system já existente, pastas de componentes ficam em PascalCase (`BalanceCard`) e assets e tokens em kebab-case (`orcabeto-mark-dark.svg`, `gold-ink`).
- Valores são exibidos em BRL, formatados com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- O gerenciador de pacotes é o npm.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
