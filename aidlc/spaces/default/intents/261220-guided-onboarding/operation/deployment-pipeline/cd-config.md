# Configuração da publicação: primeiros passos guiados

O fluxo de publicação já existe e não muda nesta intenção. Ele é o `.github/workflows/deliver.yml`, em quatro jobs (migrar, publicar, semear, conferir), com a Vercel desligada do Git. O plano express não tem etapa de CI Pipeline nem de Infrastructure Design, então esta configuração foi feita sobre o que está no repositório: o `deliver.yml`, a conferência `e2e/homologacao/entrega.spec.ts`, o `scripts/seed-dashboard-reference.mjs` e o código desta intenção.

## O que muda

| Arquivo | Mudança | Por quê |
| --- | --- | --- |
| `supabase/migrations/20261220182135_onboarding_first_steps.sql` | migração nova, aplicada pelo job migrar nos dois ambientes | a escolha de uso e a dispensa do cartão "Primeiros passos" (código desta intenção) |
| `docs/operacao/liberacao.md` | seção "Intenção 261220: primeiros passos guiados", já escrita na geração de código | o teste com as 3 duplas, a decisão sobre a política e as conferências à mão (Q2 A, Q3 A) |

Não mudam:

- **`deliver.yml`:** nenhum passo novo (Q1 A).
- **Publicar:** nenhuma variável de ambiente nova, nenhum segredo novo, nenhum cookie novo.
- **Auth:** nenhum endereço de volta mudou, então `scripts/check-auth-config.mjs` continua passando sem nenhum `apply-auth-config.mjs` antes do merge. O email do convite é enviado pelo app (Brevo), não pelo Auth.
- **Semear:** a conta fixa continua igual: uma fonte de renda e 3 organizadores compartilhados.
- **Conferir:** ver "A conferência de homologação com o fluxo novo", abaixo.
- **CI (`ci.yml`):** igual. Ele roda o `npm run verify` inteiro no pull request, inclusive a rodada completa que o Build and Test deixou para o CI.

## A migração no job migrar

O `supabase db push` aplica a migração sozinho, no merge, primeiro em homologação e, na promoção, em produção.

- **Só expande:** duas colunas que aceitam vazio em `app.user_profile` (`usage_mode`, com a restrição `user_profile_usage_mode_valid` para `shared` ou `solo`, e `first_steps_dismissed_at`), o gatilho `user_profile_first_steps_once` e as funções `app.set_my_usage_mode` e `app.dismiss_my_first_steps`, liberadas só para `authenticated`.
- **Dados que já existem:** nenhuma linha é alterada. A restrição nova vale sobre uma coluna que nasce vazia, então não há dado para corrigir antes (`team.md` › Deployment).
- **Código da publicação anterior:** o job migrar roda antes do publicar. Nesse intervalo, o código que está no ar ignora as duas colunas e não chama as funções novas.
- **Row Level Security:** a tabela `app.user_profile` já tem RLS ligada e forçada, e só a própria pessoa lê a linha dela. As colunas novas não pedem política nova.
- **Nenhum passo à mão:** a migração não cria papel com senha nem pede nada no SQL Editor.
- **Produção:** a promoção leva esta migração, então o backup de produção do dia (`scripts/backup.sh`) é obrigatório antes do merge de `develop` em `main`, pelo modelo de pull request. A linha já está em `liberacao.md`.

## A conferência de homologação com o fluxo novo (Q1 A)

`e2e/homologacao/entrega.spec.ts` entra com a conta fixa e espera chegar a `/painel`. Isso continua valendo:

- a regra de entrada (`src/app/_server/entry-landing.ts`) manda para `/painel` quem já aceitou os textos e não tem convite aberto;
- o Painel só abre os passos guiados para quem ainda não os deixou e já os começou, ou não tem nem renda nem organizador compartilhado (`guidedStepsOpen`, em `src/onboarding/domain/first-steps.ts`). A conta fixa tem renda, porque o `semear` a cria, e nunca respondeu à pergunta de uso, porque a coluna nasce vazia. Então ela fica no Painel.

O que muda para a conta fixa:

- ela passa a ver o cartão "Primeiros passos" no Painel, porque nenhum dos 3 organizadores dela tem outra pessoa. A conferência não toca no cartão, porque dispensá-lo não pode ser desfeito e ela roda a cada publicação;
- o Lighthouse do Painel mede o Painel com o cartão. Isso responde ao ponto de atenção do resumo do código: a conta de referência tem renda, então o Lighthouse mede o Painel, e não a tela dos passos guiados.

O que fica para conferir à mão em homologação está na seção da intenção 261220 de `liberacao.md`: compartilhar o link no celular, entrar pelo Google como convidado, o convite aberto com outra conta e o cartão nas contas que já existiam.

## Branch e pull request

| Branch | Estado | Próximo passo |
| --- | --- | --- |
| `feature/guided-onboarding`, criada a partir de `origin/develop` | 4 commits locais (código, liberação e o registro da intenção até o Build and Test), ainda não enviados | enviar ao GitHub e abrir um pull request único para `develop`. O escopo é express, sem fatias. Com `ci` verde, você faz o merge (merge commit) |

Ordem dos passos no `conferir` de homologação depois desse merge:

1. Saúde (`/api/saude`), email (`/api/saude/email`) e configuração (`/api/saude/config`).
2. Páginas legais e retorno do Google.
3. Ponta a ponta com a conta fixa, que entra pelo Painel com o cartão "Primeiros passos" visível.
4. Lighthouse do Painel e da fatura.
5. Lighthouse de `/` como visitante.
6. Estado `entrega-homologacao` no commit.

Uma falha em qualquer passo deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.
