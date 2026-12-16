# Descoberta de Práticas — Perguntas

Entradas: `team-practices.md` (rascunho do líder), `evidence.md`, `aidlc/spaces/default/memory/team.md` (práticas afirmadas em 2026-11-27) e a base de conhecimento do código (`code-structure`, `technology-stack`, `dependencies`, `code-quality-assessment`, `architecture`, `business-overview`).

## Já definido (não perguntado de novo)

- Duas branches protegidas, `develop` e `main`; tudo entra por pull request com o CI verde; `develop` é a branch de integração (team.md, confirmado no GitHub).
- Testes depois de implementar cada camada, com piso de 80% de cobertura que bloqueia o merge (team.md, confirmado em `vitest.config.ts` e no CI).
- Homologação publica a cada merge em `develop`; produção a cada merge de `develop` em `main`; dados em São Paulo (team.md, confirmado em `deliver.yml`).
- Prettier, ESLint, TypeScript `strict`, npm; código em inglês e interface em português (team.md, confirmado na configuração).
- Nada vai para produção antes do fim da fatia 4: a produção recebe as quatro fatias juntas (Ideação D-07, D-21).

## Q1. [Entrega] Construir primeiro uma fatia fina de ponta a ponta nesta frente? Uma fatia fina é uma versão mínima que passa por todas as camadas (banco, servidor, tela, homologação), feita primeiro para provar que as peças se conectam antes de construir o resto.

A primeira entrega já fez a sua fatia fina (entrar com email, registrar um gasto e vê-lo na lista). Esta frente muda o produto existente.

A. Sim: a fatia fina é a renda informada no perfil chegando à Divisão de um organizador compartilhado, publicada em homologação
B. Sim: a fatia fina é o painel geral mostrando só o saldo do mês, a partir da renda do perfil
C. Não: a fatia 1 é construída inteira, sem uma fatia fina antes
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Entrega] Como o trabalho de uma fatia chega a `develop` (e, com isso, à homologação)?

Na primeira entrega, as sete partes foram feitas numa única branch e entraram por dois pull requests, com merge commit. `develop` é protegida, então só recebe pull requests.

A. Uma branch por fatia: a fatia fina entra primeiro num pull request próprio, para ser conferida em homologação, e o resto da fatia num segundo pull request; merge commit, como hoje
B. Um pull request por parte da fatia, cada um indo sozinho para homologação; merge commit
C. Uma branch e um único pull request por fatia, com squash
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Entrega] Como fazer a troca da renda por vínculo pela renda da pessoa no banco?

A regra de hoje pede que toda migração funcione com o código da publicação anterior; tirar uma coluna, por isso, leva duas entregas. A produção nunca foi publicada, então só a homologação tem dados, e as rendas e receitas de lá serão descartadas (Ideação D-17).

A. Direto, numa entrega: a migração descarta as rendas e receitas e troca a estrutura; vale igual nos dois ambientes (em produção não há dados)
B. Em duas entregas, mantendo a regra de compatibilidade; o descarte também por migração
C. Direto, numa entrega, mas o descarte é feito à mão no projeto de homologação, fora das migrações
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Entrega] Os acréscimos que vieram da primeira entrega entram como práticas do time?

O rascunho acrescentou práticas que estavam nos documentos de operação e no histórico, mas não no `team.md`:
- prefixos de branch `feature/`, `fix/`, `docs/`, e mensagens de commit no formato Conventional Commits;
- migrações só para a frente, voltar atrás pela Vercel e backup do dia antes de promover uma migração;
- o caminho de uma variável de ambiente nova;
- testes de equivalência entre TypeScript e SQL, e atualizar os dublês em memória a cada mudança no banco;
- o esqueleto dos módulos (`domain/`, `application/`, `infrastructure/`, `contracts/`).

A. Sim, todos entram como práticas do time
B. Sim, menos alguns (diga quais)
C. Não: manter só o que já estava afirmado
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Fatia fina desta frente: a renda informada no perfil chegando à Divisão de um organizador compartilhado, publicada em homologação; a prática passa a valer para mudanças no produto que já existe (Q1).
- Cada fatia tem a sua branch; a fatia fina entra primeiro num pull request próprio, para ser conferida em homologação, e o resto da fatia num segundo pull request; merge commit, como hoje (Q2).
- A troca da renda por vínculo pela renda da pessoa é direta, numa entrega: a migração descarta as rendas e receitas e troca a estrutura, igual nos dois ambientes; a regra de duas entregas continua valendo para o resto (Q3).
- Todos os acréscimos da primeira entrega entram como práticas do time: prefixos de branch e Conventional Commits, migrações só para a frente, voltar atrás pela Vercel, backup antes de promover migração, o caminho de uma variável nova, testes de equivalência TS/SQL com dublês atualizados e o esqueleto dos módulos (Q4).
- Continua como estava: branches protegidas com CI, testes depois de cada camada com piso de 80%, publicação automática em homologação e produção, dados em São Paulo, e nada em produção antes do fim da fatia 4.

- Looks correct
- Request changes

[Answer]: Looks correct
