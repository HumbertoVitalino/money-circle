## O que muda

<!-- Descreva a mudança e a unidade (U1–U7) a que ela pertence. -->

## Conferências

- [ ] O CI (`npm run verify` e a varredura de segredos) passou.
- [ ] Cada migração nova funciona com o código da publicação anterior e cada tabela nova tem RLS ligado e forçado (`cicd-pipeline.md`, "Migrações compatíveis").
  - A exceção declarada da renda do perfil (intenção 261206, U1: `20261206151733_u1_income_profile.sql`) troca a estrutura numa entrega só e dispensa a compatibilidade com a publicação anterior (`team.md`, Deployment; `docs/operacao/volta-atras.md`, "Migração da renda (U1)"). Qualquer outra migração continua precisando dela.

## Para pull requests para `develop`

- [ ] Este pull request não traz migração que apaga dados, ou fiz hoje o backup da homologação (`docs/operacao/backup.md`, "Backup da homologação").

## Para pull requests de `develop` para `main`

- [ ] Este pull request não traz migração, ou rodei `scripts/backup.sh` contra a produção hoje.
