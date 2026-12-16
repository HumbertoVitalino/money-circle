# Estratégia de publicação: ajustes antes da primeira subida e painel administrativo

## Estratégia

A mesma do projeto: publicação direta (recreate) na Vercel, sem canário nem flags de funcionalidade, com a promoção entre ambientes feita por pull request.

| Etapa | Gatilho | Portão |
| --- | --- | --- |
| Pull request `feature/pre-release-admin` → `develop` | você abre e faz o merge (merge commit) | verificação `ci` verde |
| Homologação | o merge em `develop` dispara o `deliver.yml` | `entrega-homologacao` verde: migração aplicada, conferências e ponta a ponta com o 404 de `/admin` |
| Conferência à mão em homologação | você, pela lista de `docs/operacao/liberacao.md` (seção da intenção 261213) | cadastrar-se como administrador, abrir `/admin`, conferir a primeira linha de `record_daily_metrics` em `private.job_run_log` depois das 03:00 |
| Produção | o merge de `develop` em `main` no PR #15 (Q3 A) | `ci` e `entrega-homologacao` verdes; a lista de `liberacao.md`; o backup de produção do dia (há migração); a infraestrutura de produção pronta (`producao.md`) |

## Por que publicação direta serve aqui

- A migração só acrescenta e funciona com o código anterior (NFR6). Se o código voltar, as tabelas e as funções novas ficam sem uso e não atrapalham.
- O painel só é visto pelo administrador. As outras mudanças são textos da página, um link no Perfil e duas rotas que passam a exigir o aceite em vigor; todas são conferidas pela ponta a ponta.
- A produção ainda não foi publicada e não tem usuários: a primeira promoção leva tudo o que está em `develop` de uma vez (`team.md` › Deployment).

## Ordem na produção (Q3 A)

1. A infraestrutura de produção pronta, conforme `docs/operacao/producao.md`: projeto Supabase em `sa-east-1`, Auth, Google "Em produção", variáveis da Vercel (Production) e segredos do ambiente `producao` no GitHub.
2. O backup de produção do dia (`scripts/backup.sh`), exigido pelo modelo de pull request porque há migração. Na primeira publicação, o banco ainda está vazio, e o backup registra esse estado.
3. A lista de `docs/operacao/liberacao.md` conferida no PR #15.
4. Merge de `develop` em `main`: o `deliver.yml` migra, publica e confere a produção.
5. Entrar em produção com a sua conta, cadastrar-se como administrador e conferir `/admin` e o `robots.txt` (bloqueia `/admin`).
