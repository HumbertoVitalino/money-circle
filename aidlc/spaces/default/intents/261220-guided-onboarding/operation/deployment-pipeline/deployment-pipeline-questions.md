# Perguntas: publicação dos primeiros passos guiados

O fluxo de publicação já existe e está decidido pelas regras do time:

- só o `.github/workflows/deliver.yml` publica, em quatro jobs (migrar, publicar, semear, conferir), com a Vercel desligada do Git;
- merge em `develop` publica em homologação, e merge de `develop` em `main` publica em produção;
- voltar atrás é feito pela Vercel (Instant Rollback), e as migrações só vão para a frente;
- não há flags de funcionalidade.

O que esta intenção leva para a publicação:

- **Migração:** `supabase/migrations/20261220182135_onboarding_first_steps.sql`, só de expansão. Ela cria duas colunas vazias em `app.user_profile` (`usage_mode` e `first_steps_dismissed_at`), duas funções (`app.set_my_usage_mode` e `app.dismiss_my_first_steps`) e um gatilho. Não muda nenhum dado que já existe, e o código da publicação anterior ignora as colunas.
- **O que não muda:** nenhuma variável de ambiente, nenhum endereço de volta do Auth, nenhum passo novo no `deliver.yml`.
- **A conferência de homologação** (`e2e/homologacao/entrega.spec.ts`) entra com a conta fixa, que o `semear` deixa com renda e com 3 organizadores compartilhados. Pela regra dos passos guiados (`guidedStepsOpen`, em `src/onboarding/domain/first-steps.ts`), uma conta com renda que nunca começou os passos vai direto para o Painel, então a conferência continua chegando a `/painel`. A conta fixa passa a ver o cartão "Primeiros passos" no Painel, porque nenhum dos organizadores dela tem outra pessoa.
- **Branch e pull request:** a branch `feature/guided-onboarding` tem os commits desta intenção, mas ainda não foi enviada ao GitHub. Ela entra em `develop` num único pull request, porque o escopo é express e não tem fatias.

## Q1. [Entrega] O que conferir em homologação depois do merge

Os testes ponta a ponta do CI já cobrem os passos guiados, o convite por link e as telas da pessoa convidada (`e2e/onboarding/onboarding.spec.ts`, 6 testes). O que eles não cobrem, porque precisa do Google real e de um celular, já está à mão na seção "Intenção 261220" de `docs/operacao/liberacao.md`. Dispensar o cartão "Primeiros passos" não pode ser desfeito, então a conta fixa não pode tocar nele numa conferência que roda a cada publicação.

A. Nenhum passo novo no `conferir`. A conferência atual continua passando pelo Painel com a conta fixa, e o resto fica na lista à mão de `liberacao.md`. (Recomendada)
B. Acrescentar à conferência de homologação uma checagem só de leitura: o cartão "Primeiros passos" aparece no Painel da conta fixa, sem tocar em "Dispensar".
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Quando os primeiros passos vão para produção

A medida da intenção (NFR6) é que pelo menos 2 de 3 duplas novas cheguem sozinhas às duas pessoas no mesmo organizador, em homologação. Com menos de 2, a intenção não está pronta.

A. Depois do merge em `develop` e da `entrega-homologacao` verde, você faz o teste com as 3 duplas em homologação e confere a lista de `liberacao.md`. Só então abre a promoção de `develop` para `main`, com o backup de produção do dia, porque a promoção leva uma migração. A decisão e o merge são seus. (Recomendada)
B. Promover para `main` logo depois de a homologação ficar verde, e fazer o teste com as duplas já em produção.
X. Other (please specify)

[Answer]: A

## Q3. [Produto] A política de privacidade e os dois dados novos

O perfil passa a guardar a escolha de uso ("Com outra pessoa" ou "Só para mim") e o momento em que a pessoa dispensou o cartão. A política em vigor (`src/account/legal/privacy-policy/2026-12-v3.md`) não cita esses dois dados. Uma versão nova da política faz toda conta voltar para "Antes de começar", inclusive a conta fixa de homologação. Então a conferência fica parada ali até alguém entrar com ela e aceitar de novo.

A. Decidir na lista de `liberacao.md`, antes da promoção para `main`. Se você publicar uma versão nova, ela entra por um pull request próprio, e o plano dele inclui aceitar de novo com a conta fixa de homologação. (Recomendada)
B. Publicar uma versão nova da política nesta intenção, antes do pull request para `develop`. Isso volta à geração de código.
X. Other (please specify)

[Answer]: A
