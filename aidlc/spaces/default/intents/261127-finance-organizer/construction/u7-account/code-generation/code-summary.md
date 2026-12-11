# Resumo do Código — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

## O que foi construído

- **Aceite da política e dos termos com versões** (US1.6; BR21.1–BR21.5, BR21.23, BR21.25): textos v1 em `src/account/legal/` (rascunhos marcados para a revisão do dono do produto), catálogo com a versão em vigor pelo fuso de Brasília, caixa de aceite no "Criar conta" com os textos abertos por cima do formulário, aceite gravado na confirmação (canal `signup-form`) e "Antes de começar" para o primeiro acesso sem perfil e para versões novas (canal `before-you-start`).
- **Entrar com Google** (US1.2; BR21.6–BR21.8): `/auth/google` (início PKCE, POST) e `/auth/google/retorno`; o retorno nunca ativa ninguém.
- **Recuperar a senha** (US1.3; BR21.9–BR21.11, BR21.20): T2 (`/recuperar-senha`) com resposta sempre igual e limitador HMAC (1 por 60 s, 5 por hora), modelo de email em português, link gasto só no "Continuar" (`/auth/recuperar`), marcador `recovery_link_use` para separar "já foi usado" de "expirou", "Criar nova senha" encerrando os outros aparelhos.
- **Sessão de 30 dias e Sair** (US1.4; BR21.12, BR21.13, BR21.22): `session_id` na identidade, `private.assert_live_session` no comando que abre toda transação da pessoa, `SessionRevokedError` tratado em ações, rotas e páginas, cookie assinado `session_meta` lido pelo proxy antes de qualquer renovação, "Sair" só deste aparelho.
- **Perfil** (F7): Tema (Automático, Claro, Escuro, aplicado no servidor antes da primeira pintura), Privacidade e dados (`/perfil/privacidade`, aceite mais recente e email de contato do ambiente), Sair e Excluir minha conta.
- **Excluir a conta tudo ou nada** (US6.2; BR21.16–BR21.19): `app.lock_my_account()` e `app.delete_my_account()` com `AccountDeleted` e as reações já registradas na mesma transação; "Não quero criar a conta" (`app.delete_my_unactivated_account()`, BR21.24).
- **Banco**: tabelas `policy_acceptance`, `account_deletion_log`, `recovery_link_use` e `private.job_run_log`, Row Level Security ligado e forçado nas quatro, funções restritas, teste de catálogo das referências a `auth.users`, pg_cron com as quatro tarefas diárias.
- **Operação**: `scripts/backup.sh` (35 dias e exportação criptografada da lista de exclusões), `ops:redelete` (reexclusão depois de restaurar um backup), `scripts/check-auth-config.mjs`, conferências do Auth na esteira (`ci.yml`, `deliver.yml`, `auth-config.yml` novo) e os roteiros de `docs/operacao/`.

## Arquivos criados ou alterados

Os Steps 1 a 10 estão no commit `55369cc` ("feat(app): add U7 account flows and U6 coverage"), que também leva a cobertura da U6 (`e2e/u6/*`, `e2e/support/income-split.ts` e os testes da U6 de `src/income-split/`, `src/app/(app)/divisao/`, `src/ui-kit/SplitPanel/`, `src/ui-kit/IncomeDialog/`); esses arquivos da U6 não estão listados abaixo. O Step 11 e a correção achada nele estão na árvore de trabalho, sem commit.

**Banco e configuração**
- Criados: `supabase/migrations/20261204011236_u7_account.sql` (gerada por `npm run db:generate`), `supabase/migrations/20261204011300_u7_account_security.sql` (à mão), `supabase/migrations/meta/20261204011236_snapshot.json`, `supabase/templates/recovery.html`.
- Alterados: `supabase/config.jsonc`, `supabase/migrations/meta/_journal.json`, `src/platform/db/schema.ts`, `.env.example`, `scripts/local-env.mjs`, `next.config.ts` (`outputFileTracingIncludes` dos textos legais), `package.json` (`ops:redelete`).

**Plataforma (sessão viva em toda transação)**
- Alterados: `src/platform/auth/identity.ts` (+ `identity.test.ts` criado), `src/platform/auth/cookies.ts` (+ teste), `src/platform/db/person-transaction.ts` (+ teste), `src/platform/db/errors.ts`, `src/platform/db/server-call.ts` (+ teste), `src/platform/log/logger.ts` (+ teste), `src/platform/rate-limit/limiter.ts` (+ teste), `src/proxy.ts` (+ `src/proxy.test.ts`).
- Chamadores trocados para `PersonSession`: `src/app/_server/use-cases.ts`, `category-use-cases.ts`, `organizer-use-cases.ts`, `overview-use-cases.ts`, `ledger-use-cases.ts`, `income-split-use-cases.ts`, `quick-record-categories.ts` (+ teste), `src/app/_server/request.ts`, e os handlers e páginas de `src/app/(app)/` (`actions.ts`, `app-handlers.ts`, `ledger-*`, `organizer-*`, `overview-*`, `split-*`, `inicio/`, `lancamentos/[id]/`, `membros/`, `resumo/`, `divisao/page.tsx`, `perfil/cartoes/`, `perfil/categorias/`, `perfil/exportar/`, `perfil/recorrentes/`), `src/app/convite/invite-handlers.ts`.
- Criados: `src/app/_server/session-ended.ts` (+ teste), `src/app/_server/redirect-response.ts`.

**Account (domínio, aplicação, infraestrutura, textos legais)**
- Criados: `src/account/legal/catalog.ts`, `markdown.ts`, `read-document.ts`, `privacy-policy/2026-12-v1.md`, `terms/2026-12-v1.md` (+ testes do catálogo e do markdown); `src/account/domain/policy-acceptance.ts`, `session-meta.ts`, `account-deletion.ts`, `theme.ts` (+ testes); `src/account/application/accept-policy.ts`, `delete-account.ts`, `give-up-signup.ts`, `read-privacy.ts`, `redelete-accounts.ts`, `request-password-recovery.ts` (+ testes); `src/account/infrastructure/policy-acceptance-repository.ts`, `account-deletion-repository.ts`, `recovery-link-repository.ts` (+ teste).
- Alterados: `src/account/application/activate-person.ts` (+ teste), `src/testing/in-memory.ts`, `src/testing/activation-harness.ts`.

**Servidor e telas**
- Criados: `src/app/_server/account-use-cases.ts`, `src/app/_server/legal-documents.ts`, `src/app/account-messages.ts`, `src/app/LegalPage.tsx`, `src/app/politica-de-privacidade/page.tsx`, `src/app/termos-de-uso/page.tsx`, `src/app/antes-de-comecar/` (página, tela, ações, handlers e testes), `src/app/(auth)/recuperar-senha/` (página, formulário, ações, handlers e testes), `src/app/(auth)/recovery-email.ts`, `src/app/auth/google/` (`route.ts`, `retorno/route.ts`, `google.ts` + teste), `src/app/auth/recuperar/` (página, "Continuar", ações, `recovery-link.ts` e testes), `src/app/auth/sair/route.ts`, `src/app/nova-senha/` (página, formulário, ações, `new-password.ts` e testes), `src/app/api/saude/config/` (rota, `config-health.ts` + teste), `src/app/(app)/perfil/AccountItems.tsx`, `account-actions.ts`, `account-handlers.ts` (+ testes), `src/app/(app)/perfil/privacidade/` (página, tela + teste).
- Alterados: `src/app/(auth)/actions.ts`, `auth-handlers.ts`, `messages.ts`, `criar-conta/` (formulário, página, teste), `entrar/` (formulário, página, teste), `src/app/auth/confirmar/confirm.ts`, `src/app/(app)/perfil/page.tsx`, `src/app/(app)/messages.ts`, `src/app/layout.tsx`, `src/app/globals.css`.

**Design system**
- Criados: `src/ui-kit/LegalDocumentDialog/` (`LegalDocumentDialog.tsx`, `LegalText.tsx` + teste), `src/ui-kit/PolicyAcceptance/`, `src/ui-kit/ThemeSelector/`, `src/ui-kit/DeleteAccountDialog/` (cada um com teste), `src/ui-kit/registrations/u7.ts`.
- Alterados: `src/ui-kit/extension-registry.ts`, `src/ui-kit/ConfirmDialog/ConfirmDialog.tsx` (`confirmDisabled` e foco no botão depois de uma falha), `src/ui-kit/tokens.css`, `src/ui-kit/States/States.test.tsx`.

**Operação e esteira**
- Criados: `scripts/check-auth-config.mjs` (+ `check-auth-config.test.mjs`), `scripts/ops-redelete.ts`, `scripts/ts-paths-register.mjs`, `scripts/ts-paths-hooks.mjs`, `.github/workflows/auth-config.yml`, `docs/operacao/liberacao.md`.
- Alterados: `scripts/backup.sh`, `.github/workflows/ci.yml`, `.github/workflows/deliver.yml`, `docs/operacao/ambientes.md`, `segredos.md`, `backup.md`, `volta-atras.md`, `observabilidade.md`.

**Testes de integração**
- Criados: `tests/integration/u7/deletion-feasibility.test.ts`, `rls.test.ts`, `functions.test.ts`, `jobs.test.ts`, `live-session.test.ts`, `repositories.test.ts`, `deletion.test.ts`, `server.test.ts`, `restore.test.ts`.
- Alterados: `tests/integration/support/db.ts` (`liveSession`, `endSession`, `testAcceptance`), `tests/support/mail.ts` (`recoveryLinkFor`) e os testes de integração da U1 à U6 que chamam `withPersonTransaction` ou ativam pessoas.

**Step 11 (nesta sessão, sem commit)**
- Criados: `e2e/u7/signup-acceptance.spec.ts`, `before-you-start.spec.ts`, `recovery.spec.ts`, `session.spec.ts`, `delete-account.spec.ts`, `a11y-keyboard.spec.ts`, `e2e/support/account-flows.ts`.
- Alterados: `e2e/support/account.ts` (caixa de aceite no cadastro; `acceptOnBeforeYouStart`), `e2e/support/organizers.ts` (`signIn` passa por "Antes de começar" quando a conta não tem perfil), `e2e/u1/keyboard.spec.ts`, `e2e/u3/invite.spec.ts` (caixa de aceite).
- Correção achada pelo e2e: `src/app/(auth)/auth-handlers.ts` e `src/app/(auth)/actions.ts` (destino depois de "Entrar"), com quatro testes novos em `tests/integration/u7/server.test.ts`.

## Decisões principais

- **Sessão conferida no banco em toda transação.** O comando que abre a transação da pessoa é `select set_config(...), set_config(...), private.assert_live_session($sessionId, $personId)`; `SESSION_REVOKED` sai com SQLSTATE próprio `P0401` e vira `SessionRevokedError`. Apagar a linha de `auth.sessions` (Sair, troca de senha, exclusão) impede leitura e escrita mesmo com o token ainda dentro dos 900 s.
- **Login nunca ativa.** Pela BR21.25, o `SignupAcceptance` gravado no `user_metadata` só vale na confirmação daquele cadastro; quem entra (senha ou Google) sem perfil vai a "Antes de começar", cujo "Continuar" ativa com o aceite das versões atuais.
- **Destino depois de "Entrar" escolhido no servidor (Step 11).** O `redirect` de uma Server Action renderiza o destino dentro da própria resposta da ação, e o redirecionamento do proxy nessa busca interna era seguido sem mudar o endereço: quem tinha aceite pendente via "Antes de começar" com o endereço `/inicio`. `handleSignIn` passou a ler o último aceite na sessão nova e devolver `landing` (`/antes-de-comecar` ou `/inicio`); se a leitura falhar, vai a `/inicio` e o proxy decide lá (recuperável, nunca contorna o aceite).
- **`session_meta` assinado** com HMAC-SHA256 (`node:crypto`), `{ sid, pv, tv, lu }`, `lu` em milissegundos, regravado no máximo a cada hora; os 30 dias parados são conferidos antes de qualquer renovação do token. Server Actions com aceite pendente passam com o cabeçalho `x-acceptance-pending`, que só o proxy escreve, e recusam sem efeito.
- **Exclusão** na ordem do contrato 5: trava, publica `AccountDeleted` (reações da U3 e dos cartões na mesma transação), apaga; `app.delete_my_account` exige o marcador que a reação dos Organizers grava, garantindo no banco que o evento foi publicado. "Conta já excluída" responde sem erro técnico.
- **Textos legais lidos do disco** só nas versões do catálogo; as páginas `/politica-de-privacidade` e `/termos-de-uso` ficaram dinâmicas porque o layout raiz lê o cookie `theme` (ver Desvios).
- **Nenhuma dependência nova**; nenhum dado monetário gravado pela U7; segredos só no ambiente (`SESSION_META_SECRET`, `PRIVACY_CONTACT_EMAIL`).

### Ajustes 1 a 5 do plano

1. **Ordem dos primeiros passos — aplicado.** Migrações (Step 3), viabilidade e testes do banco (Step 4), e só então a mudança de `withPersonTransaction` com todos os chamadores (Step 5), verde antes de qualquer código de produto novo.
2. **Parada se a viabilidade falhar — não foi necessária.** `tests/integration/u7/deletion-feasibility.test.ts` provou no Supabase local (Postgres 17.12, GoTrue 2.198) que o dono das migrações trava e apaga a linha de `auth.users`, com `identities`, `sessions` e `refresh_tokens` em cascata, e que um erro depois da remoção desfaz tudo. BR21.17 não voltou ao Desenho Funcional.
3. **Marcador de links de recuperação — aplicado.** `app.mark_recovery_link_used` e `app.recovery_link_was_used`, executáveis só por `app_server`, chamadas pela lista fechada de `withServerCall` (`recovery-link-repository.ts`). Para isso a migração dá `usage` no esquema `app` a `app_server`, sem privilégio em nenhuma tabela.
4. **`SESSION_META_SECRET` — aplicado em parte.** `/api/saude/config` exige os 64 caracteres. A recusa de um segredo com menos de 32 caracteres (`SessionMetaSecretError`) acontece no primeiro uso, ao assinar o cookie no proxy, e não na inicialização da aplicação: não há verificação na partida (por exemplo em `instrumentation.ts`). Ver Desvios.
5. **Plano B do `EXECUTE` — não foi necessário.** `tests/integration/u7/functions.test.ts` prova que a permissão de `private.assert_live_session` é conferida como `app_server`, antes de `set_config('role')` valer. A migração dá `EXECUTE` só a `app_server` (revogado de `public`, `anon`, `authenticated` e `service_role`).

## Cobertura de testes

Comandos reais rodados nesta sessão (Windows, Supabase local no Docker, app em `next build` + `next start`):

| Nível | Comando | Resultado |
|---|---|---|
| Unidade (domínio, textos legais, casos de uso, plataforma) | `npx vitest run --project unit src/account src/platform src/testing` | 30 arquivos, 256 testes, todos verdes |
| Servidor e telas | `npx vitest run --project unit src/proxy.test.ts "src/app/(auth)" src/app/auth "src/app/(app)/perfil" src/app/antes-de-comecar src/app/api/saude src/app/nova-senha src/ui-kit/LegalDocumentDialog src/ui-kit/PolicyAcceptance src/ui-kit/ThemeSelector src/ui-kit/DeleteAccountDialog` | 27 arquivos, 191 testes, todos verdes |
| Integração da U7 | `npx vitest run --project integration tests/integration/u7` (no Git Bash) | 9 arquivos, 76 testes, todos verdes |
| Integração do servidor (depois da correção do Step 11) | `npx vitest run --project integration tests/integration/u7/server.test.ts` | 12 testes, todos verdes (4 novos) |
| Script da esteira | `node --test scripts/check-auth-config.test.mjs` | 10 testes, todos verdes |
| Ponta a ponta da U7 | `npx playwright test e2e/u7` | 8 testes em 6 arquivos, todos verdes |
| Specs da U1 e da U3 tocadas | `npx playwright test e2e/u1/keyboard.spec.ts e2e/u3/invite.spec.ts` | 5 testes, todos verdes |
| Ponta a ponta completa (U1 a U7) | `npx playwright test` | 56 testes, todos verdes |
| Estabilidade do teste de teclado | `npx playwright test e2e/u7/a11y-keyboard.spec.ts -g "teclado" --repeat-each 10` | 10 de 10 verdes |

Também rodados: `npx tsc --noEmit` (sem erros), `npx eslint` nos arquivos tocados nesta sessão com `--max-warnings=0` (sem avisos) e `npx prettier --write` nos mesmos arquivos.

Testes da U7 por camada (contados nos arquivos da unidade): cerca de 70 de unidade do Account (domínio, catálogo, casos de uso, repositório do marcador), cerca de 69 de handlers e do proxy (o `src/proxy.test.ts` inclui os testes anteriores à U7), 60 de componentes e telas, 76 de integração, 10 do script da esteira e 8 de ponta a ponta. O plano estimava cerca de 120 (9 de ponta a ponta); o volume ficou acima nas camadas de unidade e integração e com 8 testes de ponta a ponta que cobrem os 6 arquivos pedidos.

Ponta a ponta, o que cada arquivo prova:
- `signup-acceptance`: sem a caixa nada é criado e nenhum email sai; com ela, a confirmação ativa e grava um aceite das versões atuais pelo canal `signup-form`, visto em "Privacidade e dados".
- `before-you-start`: versão antiga leva toda página protegida a "Antes de começar", "Continuar" grava o novo aceite (`before-you-start`); "Não quero criar a conta" remove do Auth quem não ativou.
- `recovery`: email levado a T2 sem passar pelo endereço, link do capturador local gasto só no "Continuar", senha fraca recusada, outros aparelhos encerrados, link reusado "já foi usado", senha antiga recusada.
- `session`: "Sair" apaga os cookies e voltar não mostra dados; o outro aparelho continua lendo e gravando.
- `delete-account`: confirmação EXCLUIR, a pessoa some do Auth e do perfil, o outro membro vê o gasto como "ex-membro" e os totais do mês (saldo, receitas, despesas) iguais.
- `a11y-keyboard`: axe (WCAG 2.1 AA) sem violações em T1 (com erros e com a política aberta), "Antes de começar", T2, "Continuar", "Criar nova senha", Perfil, Privacidade e dados e o diálogo de exclusão; criar conta com aceite, trocar o tema e excluir a conta só com o teclado.

O piso de 80% de linhas (`vitest.config.ts`) é medido pela Build and Test sobre a suíte completa; não foi medido nem alterado nesta etapa.

## Testes escritos mas não executados nesta etapa

- Nenhum teste da U7 ficou sem execução: os seis arquivos de `e2e/u7/` rodaram e passaram.
- `scripts/backup.sh` não foi executado (é o roteiro do operador contra a produção); a sintaxe foi conferida com `bash -n` no Step 10 e o modo `--export` que ele chama foi rodado contra o banco local pelo `restore.test.ts`.
- Pré-requisito de ambiente: `tests/integration/u7/restore.test.ts` chama `openssl` pelo PATH. No PowerShell desta máquina o `openssl` não existe e o arquivo falha no `beforeAll` (os 4 testes ficam pulados); no Git Bash (`/mingw64/bin/openssl`) os 76 testes de integração da U7 passam. O CI (Ubuntu) tem `openssl`.

## Desvios do plano

- **Correção de produto achada no Step 11** (dentro do escopo da U7): o destino depois de "Entrar" passou a ser escolhido no servidor (ver Decisões principais). Nenhum elemento novo no modelo de dados.
- **`e2e/u7/delete-account.spec.ts`**: o rascunho esperava o "Total dividido" igual depois da exclusão, mas pela regra da U6 a Divisão só existe com dois membros ativos e Ana fica sozinha em Casa. O teste confere os totais do organizador (BR21.19: saldo, receitas e despesas do mês) e que `/divisao` volta ao Início; o "Total dividido" de antes da exclusão continua conferido.
- **Teste de teclado do Tema**: cada seta é segurada por 50 ms e o teste espera a escolha gravada antes da próxima. O Radix só marca o item focado enquanto a seta está pressionada, e o keydown+keyup instantâneo do Playwright perdia a marcação com a página ocupada (5 de 8 falhas antes; 10 de 10 verdes depois). Nenhuma asserção foi removida.
- **Ajuste 4 em parte**: a recusa do segredo curto acontece no primeiro uso, não na partida da aplicação.
- **Páginas legais dinâmicas**: o layout raiz lê o cookie `theme` para aplicar o tema antes da primeira pintura, o que deixa todas as páginas dinâmicas, inclusive `/politica-de-privacidade` e `/termos-de-uso`, que o plano descreve como "públicas e estáticas". Continuam públicas, sem sessão e sem dado pessoal.
- **Antecipações entre passos** (registradas no diário): `liveSession` entrou no Step 4; parte do T1 (aceite no `signUp` e confirmação com `SignupAcceptance`) entrou no Step 7; os componentes e telas que as rotas do Step 8 pedem entraram no Step 8, com os testes no Step 9.
- **Testes da U1 à U6 ajustados** à sessão viva (Step 5) e à regra nova de ativação (Step 7): catálogo de RLS da U1, `activateSignedInPerson(identity, testAcceptance())`, cadastro com `accepted: true`.
- **`backup.md`** inclui `app.account_deletion_log` e `app.recovery_link_use` no `truncate` da restauração.
- **BR21.21 não construída** (atualizar o email do perfil ao entrar): exigiria uma função nova no modelo de dados que o plano não traz; fica como questão aberta.
- **Questão aberta**: "Criar nova senha" redireciona por Server Action para `/inicio?aviso=senha-alterada`; quem salvar a senha com o aceite pendente veria o conteúdo de "Antes de começar" com o endereço do Início (o mesmo efeito corrigido no "Entrar"). Não foi corrigido nesta etapa.
