# Resumo do código: onboarding guiado

Trabalho sem unidades (escopo express), na branch `feature/guided-onboarding`, criada a partir de `origin/develop`. Os 23 passos do plano estão feitos. São 83 arquivos alterados em relação a `origin/develop` (+1119 −630 linhas), mais os arquivos novos listados abaixo. Nenhuma dependência, variável de ambiente, cookie ou endereço do Auth mudou.

## Arquivos

### Novos

- **Banco:** `supabase/migrations/20261220182135_onboarding_first_steps.sql` e `supabase/migrations/meta/20261220182135_snapshot.json`. São as colunas `app.user_profile.usage_mode` e `first_steps_dismissed_at`, as funções `app.set_my_usage_mode` e `app.dismiss_my_first_steps`, e o gatilho que impede desfazer a dispensa.
- **Regras:** `src/onboarding/domain/first-steps.ts`, `guided-flow.ts`, `src/onboarding/application/load-first-steps.ts` e os testes de cada um.
- **Convite:** `src/organizers/domain/invitation-share.ts`, e a folha de convite comum em `src/app/(app)/invite/` (`InviteDialog`, `InviteForm`, `InviteSent`, `share-invitation.ts`).
- **Entrada:** `src/app/_server/entry-landing.ts`, a função única que decide para onde ir depois de entrar.
- **Ações:** `src/app/_server/onboarding-use-cases.ts`, `src/app/(app)/onboarding-actions.ts` e `onboarding-handlers.ts`.
- **Telas:**
  - `src/app/boas-vindas/GuidedSteps.tsx`, que substitui `WelcomeScreen`;
  - `src/app/boas-vindas/organizador/[id]` com `JoinedScreen.tsx`;
  - `src/app/convite/InvitationWelcome.tsx` e `SwitchAccount.tsx`;
  - `src/app/(app)/painel/PanelFirstSteps.tsx`;
  - `src/app/(app)/inicio/InviteHere.tsx`;
  - `src/app/(app)/OpenOrganizer.tsx`.
- **Componentes:** `src/ui-kit/FirstStepsCard/` e `src/ui-kit/SplitExplanation/`.
- **Testes:** `tests/integration/onboarding/` (função, migração e portas) e `e2e/onboarding/onboarding.spec.ts` (6 testes).

### Alterados

- **Portas:** `src/account/*` (escolha de uso e dispensa do cartão) e `src/organizers/*` (`listPendingInvitations`, `shareUrl` no envio e no reenvio, email do convite).
- **Dublês:** `src/testing/in-memory.ts` e os harnesses de teste.
- **Entrada:** `src/proxy.ts`, `src/app/auth/google/google.ts`, `src/app/convite/*` e `src/app/antes-de-comecar/*`.
- **Telas:**
  - Painel, Início, Membros e Divisão, em `src/app/(app)/`;
  - `OrganizerSwitcher`, `SplitPanel` e `SplitConsent`;
  - "organizador" no lugar de "espaço" em `messages.ts` e `(auth)/messages.ts`.
- **Removidos:** `src/app/boas-vindas/WelcomeScreen.tsx` e o teste dele, e `src/app/(app)/membros/InviteDialog.tsx`, que foi para `(app)/invite/`. Também saiu `shouldShowWelcome` de `src/personal-balance/domain/welcome.ts`.
- **Testes antigos ajustados ao novo fluxo, sem tirar nenhuma conferência:**
  - `e2e/support/organizers.ts`;
  - `e2e/u3/invite.spec.ts`, `a11y-keyboard.spec.ts` e `members.spec.ts`;
  - `e2e/u4-balance/welcome.spec.ts` e `e2e/u4-screens/account.spec.ts`;
  - `e2e/u1-brand/panel.spec.ts` e `e2e/u6-savings/savings.spec.ts`;
  - `tests/integration/u6-savings` e `u7-benefits` (as migrações), `tests/integration/support/mirror.ts`.
- **Documentação:** a seção "Intenção 261220" de `docs/operacao/liberacao.md`, com o teste das 3 duplas (NFR6) e a leitura da política `2026-12-v3`, que não cita nenhum dos dois dados novos.

## Decisões

- Só a escolha de uso e a dispensa do cartão ficam gravadas. O resto é derivado dos dados. `welcome_deferred_at` passou a marcar "saiu dos passos".
- O link do convite sai uma única vez, na resposta do envio ou do reenvio, para quem convidou. O banco continua guardando só o hash.
- O convite perdido ao entrar com o Google (FR4.2) foi reproduzido antes da correção: o teste de regressão está em `src/app/auth/google/google.test.ts`. A correção é a função `entry-landing`, usada pelo Google, pelo email, por "Antes de começar" e pelo `proxy`.
- Nas duas falhas de ponta a ponta do passo 22, os testes foram corrigidos e o código não. A conta de teste delas tinha só patrimônio inicial e, pela FR1.1, FR5.5 e decisão 3, agora passa pelos passos guiados. Os testes tocam "Fazer depois".

## Testes

- **`npm run verify` completo:**
  - tipos, lint e formatação: OK;
  - unidade e integração: 409 arquivos, 4298 testes, todos passaram. Cobertura de linhas de 87,85%, acima do piso de 80%, que não foi alterado;
  - ponta a ponta: 187 passaram e 3 falharam (em `e2e/u1-brand/panel.spec.ts` e `e2e/u6-savings/savings.spec.ts`).
- **Depois da correção:** os 5 testes desses dois arquivos passaram, numa reexecução só deles. O comando de ponta a ponta do passo 21 passou com 11 de 11.
- **Rodados à mão:** o orçamento de fontes (110,7 KB de 120 KB) e o Lighthouse (LCP do `/painel` com mediana de 946 ms, limite de 3000 ms), porque o verify parou antes dessas etapas.

### Escritos e não executados aqui

- **Uma rodada completa e verde do `npm run verify` depois da correção.** Ela não foi refeita (leva cerca de 50 minutos nesta máquina). O Build and Test, ou o `ci` do pull request, roda tudo de novo.
- **O login real do Google.** Ele é conferido em homologação; no local, o retorno é testado com um cliente falso.
- **O teste com as 3 duplas (NFR6).** É feito por você, em homologação.

## Desvios do plano

- Nenhum no conteúdo.
- Na execução: o banco local tinha ficado quebrado por uma tentativa interrompida (a senha do papel `app_server` e a coluna `welcome_deferred_at` estavam faltando). Foi refeito com `npm run db:start` e `npm run db:reset`, só no ambiente local.

## Pontos de atenção

- Uma conta antiga só com patrimônio, sem renda nem organizador compartilhado e sem ter tocado "Fazer depois", agora vê os passos guiados. Isso segue a FR1.1 e a FR5.5.
- O Lighthouse do Painel pode estar medindo a tela dos passos guiados, se a conta de referência dele não tiver renda. O resultado ficou dentro do limite, mas não foi conferido qual tela ele mediu.
