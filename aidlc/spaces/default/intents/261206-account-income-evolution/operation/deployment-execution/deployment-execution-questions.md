# Perguntas — Deployment Execution (intenção 261206)

**Entradas:**
- `operation/deployment-pipeline/cd-config.md`, `deployment-strategy.md` e `rollback-runbook.md`.
- `operation/environment-provisioning/environment-inventory.md`.
- `construction/build-and-test/test-results.md`.
- A execução 48803824985 do `deliver.yml` e conferências minhas na homologação, em 2026-12-11.

**O que já aconteceu:**
- **Homologação:** você fez o merge do PR #14 em `develop` às 14:34. O `deliver.yml` publicou a fatia 4 em homologação, e as quatro partes passaram:
  - **migrar:** aplicou `20261211023306_u7_benefits.sql`;
  - **semear:** recriou a semente da conta de teste;
  - **publicar:** publicou em `gru1`;
  - **conferir:** passou em 9 conferências.
- O `entrega-homologacao` ficou verde. As quatro fatias da intenção estão em homologação.
- **Pré-conferências da produção:** não passam, porque a produção ainda não existe (Environment Provisioning, Q1: A). A ordem é:
  1. a sua demonstração da fatia 4 em homologação;
  2. a sua revisão da política 2026-12-v2;
  3. criar a produção pelo `docs/operacao/producao.md`;
  4. o pull request de `develop` em `main`, com a lista de `liberacao.md`.
- **Fora de `develop`:** dois commits meus ficaram na branch depois do merge (o roteiro da produção e os registros da etapa anterior). Eles vão por um pull request novo para `develop`, com os registros desta e das próximas etapas.
- **Sem conta AWS:** a entrega usa a Vercel e o Supabase, então a conferência de identidade da AWS não se aplica.

---

## Q1. [Operação] O pull request de `develop` em `main`

A. Abrir agora o pull request de `develop` em `main` **como rascunho**, com a lista de `liberacao.md` no corpo. O rascunho não pode receber merge e não publica nada. O CI roda contra `main` e mostra se a promoção passa nos portões. Você marca a lista e tira do rascunho quando a produção existir (recomendado: a lista fica num lugar só, e o CI já prova a promoção)
B. Não abrir agora. O pull request da promoção fica para quando a produção existir
X. Other (please specify)

[Answer]: A
