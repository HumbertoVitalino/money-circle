# Plano de Código — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

## Summary

- Builds: aceite da política e dos termos com versões (formulário e "Antes de começar"), entrar com Google, recuperar a senha, sessão de 30 dias com a sessão conferida em toda transação, Sair, Tema, Privacidade e dados, excluir a conta tudo ou nada e "Não quero criar a conta", com as tarefas agendadas, a reexclusão depois de restaurar um backup e as conferências de configuração na esteira.
- Touches: `src/platform/` (identidade com sessão, `withPersonTransaction`, cookie `session_meta`, esquema, registrador), todos os chamadores de `withPersonTransaction` em `src/app/_server/` e nos testes de integração, `src/account/` (textos legais, aceite, exclusão, recuperação), `src/proxy.ts`, `src/app/` (páginas e rotas novas, Perfil, T1), `src/ui-kit/` (diálogos, Tema, registro `u7.ts`), duas migrações, `supabase/config.jsonc` e `templates/recovery.html`, `scripts/` (backup, `ops-redelete`, `check-auth-config`), `.github/workflows/` (`ci.yml`, `deliver.yml`, `auth-config.yml` novo), `docs/operacao/`, `tests/integration/u7/` e `e2e/u7/`.
- Tests: cerca de 120 testes: cerca de 50 de unidade, 18 de componentes e telas, 42 de integração contra o Supabase local e 9 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u7-account/functional-design/` (`entities.md`, `rules.md` BR21.1–BR21.25, `functional-spec.md` F1–F8, respostas Q1–Q7).
- NFR: `construction/u7-account/nfr-requirements/` e `nfr-design/`, com `security-design.md` §1–§11 como fonte das tabelas, das funções restritas, do cookie e das tarefas.
- Infraestrutura: `construction/u7-account/infrastructure-design/` (configuração do Auth, cliente Google, variáveis novas, conferências da esteira, monitoramento).
- Contratos: `inception/contract-design/contract-summary.md` (`AccountPortV1`, `AccountDeleted` e as reações já registradas, contrato 5).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md` (FR1.2–FR1.5, FR9.2–FR9.4, NFR7, NFR14).

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependências novas:** nenhuma. O HMAC usa `node:crypto`; os diálogos e o Tema usam os componentes shadcn/ui do Orçabeto que já existem.
- **Dinheiro:** a U7 não grava valores monetários.
- **Segredos:** `SESSION_META_SECRET` e `PRIVACY_CONTACT_EMAIL` só no ambiente; o `.env.example` traz só os nomes.

## Ajustes ao desenho, a partir das revisões

1. **Ordem dos primeiros passos.** O desenho NFR pede a mudança de `withPersonTransaction` antes do teste de viabilidade. A mudança chama `private.assert_live_session`, que nasce na migração, então a ordem fica: migrações (Step 3), viabilidade e testes do banco (Step 4), e a mudança de `withPersonTransaction` com todos os chamadores (Step 5). Nenhum código de produto novo entra antes do Step 5 terminar verde.
2. **Parada se a viabilidade falhar.** Se o Step 4 mostrar que o dono das migrações não consegue travar e apagar a linha em `auth.users` dentro da transação, a construção para e BR21.17 volta ao Desenho Funcional, como diz `security-design.md` §6.
3. **Marcador de links de recuperação.** `app.recovery_link_use` não tem pessoa e tem Row Level Security forçado sem políticas. Por isso é gravado e lido por duas funções da lista fechada de `withServerCall` da U1, executáveis só por `app_server`.
4. **`SESSION_META_SECRET`.** A aplicação recusa iniciar sem um valor de ao menos 32 caracteres; a conferência `/api/saude/config` da esteira exige os 64 caracteres definidos no Desenho de Infraestrutura.
5. **Plano B do `EXECUTE`.** Se o teste do Step 4 mostrar que a permissão de `private.assert_live_session` é conferida depois de `set_config('role')`, a migração dá `EXECUTE` também a `authenticated` (`security-design.md` §1), e o `code-summary.md` registra isso.

## Passos

### Step 1 — Estrutura e configuração

- [x] Criar `src/account/legal/`, `tests/integration/u7/` e `e2e/u7/`.
- [x] `.env.example`: acrescentar `SESSION_META_SECRET` e `PRIVACY_CONTACT_EMAIL`, sem valores. `scripts/local-env.mjs`: gravar valores de teste locais no `.env.local` (segredo aleatório de 64 caracteres e um email `privacidade@` local).
- [x] `supabase/config.jsonc`: `jwt_expiry` 900; `additional_redirect_urls` com `http://localhost:3000/auth/google/retorno` e `http://localhost:3000/auth/recuperar`; `auth.rate_limit.email_sent` 30; `auth.email.template.recovery` apontando para `./supabase/templates/recovery.html` (infrastructure-specification).
- [x] Criar `supabase/templates/recovery.html`, com o link `{{ .SiteURL }}/auth/recuperar?token_hash={{ .TokenHash }}`, em português (security-design §5).
- [x] `src/platform/log/logger.ts`: acrescentar os prefixos `auth`, `policy` e `account` (NFR13.15).
- [x] Criar `src/ui-kit/registrations/u7.ts` e listá-lo em `src/ui-kit/extension-registry.ts`: itens de Perfil Tema, Privacidade e dados, Sair e Excluir minha conta, na ordem de `mockups.md` (F7).

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/account src/platform` e ver os testes da U1 à U6 verdes antes de mudar o código.

### Step 3 — Banco

- [x] Em `src/platform/db/schema.ts`, declarar as tabelas abaixo e gerar a migração com `npm run db:generate`:
  - `policy_acceptance` (FR9.3, AC1.6.3, BR21.3, `entities.md` PolicyAcceptance): `id`, `person_id`, `policy_version`, `terms_version`, `accepted_at`, `channel` (`signup-form | before-you-start`), com a restrição única `(person_id, policy_version, terms_version)` e o índice `(person_id, accepted_at desc)` para ler o aceite mais recente (NFR10.16);
  - `account_deletion_log` (NFR12.3, security-design §6 e §11): `person_id` (chave) e `deleted_at`, com índice em `deleted_at` para a limpeza de 35 dias;
  - `recovery_link_use` (BR21.10, security-design §5): `token_hash_hmac` (chave) e `used_at`, com índice em `used_at` para a limpeza de 2 dias.
- [x] Escrever à mão a migração `u7_account_security`:
  - tabela `private.job_run_log` (NFR13.15, NFR13.16, observability-design): `id`, `job`, `ran_at`, `removed`, `pending`, `ok`;
  - Row Level Security ligado e forçado nas quatro tabelas; em `policy_acceptance`, só `SELECT` e `INSERT` com `person_id = auth.uid()`; nas outras três, nenhuma política (NFR3.30);
  - `private.assert_live_session(session_id, person_id)`, `security definer`, `EXECUTE` só para `app_server` (NFR14.15, security-design §1);
  - `app.lock_my_account()` e `app.delete_my_account()`, `security definer`, `EXECUTE` só para `authenticated`, sempre com `auth.uid()` (NFR3.31, NFR9.30, security-design §6);
  - `app.delete_my_unactivated_account()` (BR21.24, NFR3.32);
  - `app.mark_recovery_link_used(hash)` e `app.recovery_link_was_used(hash)`, `EXECUTE` só para `app_server` (ajuste 3);
  - teste de catálogo: a migração falha se outra tabela, além de `user_profile`, referenciar `auth.users` (security-design §6);
  - extensão pg_cron e as quatro tarefas em UTC, gravando em `private.job_run_log`: `revoke_idle_sessions` (06:15), `cleanup_unactivated_users` (06:30, até 500), `purge_deletion_log` (06:45, 35 dias) e `purge_recovery_link_use` (07:00, 2 dias) (NFR14.8, NFR3.32, NFR12.3, NFR9.33).
- Histórias: US1.3, US1.4, US1.6, US6.2. Regras: BR21.3, BR21.10, BR21.12, BR21.17, BR21.18, BR21.24.

### Step 4 — Viabilidade e testes do banco

- [x] `tests/integration/u7/deletion-feasibility.test.ts`, o primeiro teste da unidade: como pessoa com sessão, `app.lock_my_account()` e `app.delete_my_account()` apagam a linha em `auth.users` com `auth.identities`, `auth.sessions` e `auth.refresh_tokens` em cascata; um erro depois da remoção desfaz tudo (ajuste 2).
- [x] `tests/integration/u7/rls.test.ts`: `policy_acceptance` só da própria pessoa nas quatro operações; `account_deletion_log`, `recovery_link_use` e `private.job_run_log` sem acesso para `authenticated` (NFR3.30).
- [x] `tests/integration/u7/functions.test.ts`:
  - `assert_live_session` com sessão viva, sessão apagada, `not_after` vencido e pessoa trocada; prova da ordem do `EXECUTE` antes de `set_config('role')` (ajuste 5);
  - `delete_my_unactivated_account` só sem perfil;
  - as funções do marcador só para `app_server`;
  - o teste de catálogo das referências a `auth.users`.
- [x] `tests/integration/u7/jobs.test.ts`: cada tarefa chamada diretamente remove o que deve, respeita o limite de 500, é idempotente e grava `private.job_run_log` (NFR9.33, NFR10.17).
- [x] Rodar `npx vitest run --project integration tests/integration/u7/deletion-feasibility.test.ts tests/integration/u7/rls.test.ts tests/integration/u7/functions.test.ts tests/integration/u7/jobs.test.ts`.

### Step 5 — A sessão viva em toda transação

- [x] `src/platform/auth/identity.ts`: `Identity` ganha `sessionId`, lido do `session_id` do token; sem ele, `identityFromClient` devolve `null` (NFR14.15).
- [x] `src/platform/db/person-transaction.ts`: `withPersonTransaction({ personId, sessionId }, work)`; o comando de abertura vira `select set_config(...), set_config(...), private.assert_live_session($sessionId, $personId)`; `session_id` entra nas claims. `src/platform/db/errors.ts`: novo erro `SessionRevokedError` para `SESSION_REVOKED`.
- [x] Trocar o `personId` pela sessão (`PersonSession`) em todos os chamadores de `src/app/_server/` (`use-cases.ts`, `category-use-cases.ts`, `organizer-use-cases.ts`, `overview-use-cases.ts`, `ledger-use-cases.ts`, `income-split-use-cases.ts`, `quick-record-categories.ts`) e nos handlers que os chamam. O TypeScript estrito aponta cada chamada.
- [x] Tratamento de `SessionRevokedError`: Server Actions e Route Handlers apagam os cookies e respondem "Sua sessão terminou. Entre de novo para continuar." (BR21.22); Server Components redirecionam para `/auth/sair?motivo=sessao`.
- [x] `tests/integration/support/db.ts`: `liveSession(person)` grava uma linha em `auth.sessions`, como dono do banco, e devolve `{ personId, sessionId }`. Trocar os chamadores de `withPersonTransaction` nos testes de integração da U1 à U6 por essa sessão.
- [x] `src/platform/db/person-transaction.test.ts`: identidade sem sessão recusada, comando de abertura com os parâmetros, `SESSION_REVOKED` virando `SessionRevokedError`.
- [x] `tests/integration/u7/live-session.test.ts`: transação com sessão apagada não lê nem grava; "Sair" de um aparelho não afeta outro.
- [x] Rodar `npx vitest run --project unit src/platform src/app` e `npx vitest run --project integration tests/integration`, todos verdes, antes do próximo passo.
- Histórias: US1.4. Regras: BR21.12, BR21.13, BR21.22.

### Step 6 — Domínio do Account

- [x] `src/account/legal/`: `privacy-policy/2026-12-v1.md` e `terms/2026-12-v1.md` (rascunho da versão 1, marcado para a revisão do dono do produto, sem orientação jurídica; serviços e prazos de NFR7.20 e NFR12.2), e `catalog.ts` com `LEGAL_DOCUMENTS` e `currentVersion(kind, now)` pelo fuso de Brasília (BR21.23, Q5).
- [x] `src/account/domain/policy-acceptance.ts`: aceite válido só com as versões atuais; `needsAcceptance(latest, current)`; regras do `SignupAcceptance` (BR21.2–BR21.5, BR21.25).
- [x] `src/account/domain/session-meta.ts`: assinar e conferir o cookie `{ sid, pv, tv, lu }` com HMAC-SHA256; decisões "expirada" (mais de 720 h), "regravar" (mais de 1 h) e "aceite pendente" (security-design §2, BR21.12).
- [x] `src/account/domain/account-deletion.ts`: confirmação "EXCLUIR" sem espaços nas pontas (BR21.16).
- [x] `src/account/domain/theme.ts`: `automatic | light | dark`, padrão `automatic` (BR21.15).
- [x] Testes de unidade ao lado de cada arquivo: catálogo (versão atual, vigência futura, fuso), aceite, `session-meta` (assinatura inválida, `sid` trocado, 720 h, 1 h, valores iniciais de `lu`), confirmação e tema.
- [x] Rodar `npx vitest run --project unit src/account/legal src/account/domain`.
- Histórias: US1.4, US1.6, US6.2, US6.3. Regras: BR21.1–BR21.5, BR21.12, BR21.15, BR21.16, BR21.23, BR21.25.

### Step 7 — Casos de uso e repositórios do Account

- [x] `src/account/infrastructure/policy-acceptance-repository.ts` (gravar, ler o mais recente) e `account-deletion-repository.ts` (chama `lock_my_account`, `delete_my_account` e `delete_my_unactivated_account`); `recovery-link-repository.ts` pela lista fechada de `withServerCall`.
- [x] `src/account/application/activate-person.ts`: a ativação passa a exigir o aceite das versões atuais, gravado na mesma transação que o perfil e `AccountActivated` (BR21.3); o `SignupAcceptance` só pela confirmação (BR21.25).
- [x] `src/account/application/accept-policy.ts`: primeiro acesso (ativação com `before-you-start`) e versão nova (novo aceite); versões diferentes das atuais recusam sem gravar (BR21.4, NFR9.33).
- [x] `src/account/application/delete-account.ts`: trava, "conta já excluída" sem erro quando a linha não existe, publica `AccountDeleted` com as reações já registradas, apaga (BR21.17, BR21.18, NFR9.30).
- [x] `src/account/application/give-up-signup.ts` (BR21.24), `read-privacy.ts` (aceite mais recente e email do ambiente, BR21.14) e `request-password-recovery.ts` (limitador HMAC de 1 por 60 s e 5 por hora, sempre a mesma resposta, BR21.9, BR21.20).
- [x] `src/account/application/redelete-accounts.ts`: para cada pessoa da lista excluída depois da data do backup, roda `delete-account` com uma sessão temporária (security-design §11).
- [x] `src/testing/in-memory.ts`: aceites e exclusões em memória. Testes de unidade de cada caso de uso, de 5 a 8 por arquivo.
- [x] `tests/integration/u7/repositories.test.ts` e `tests/integration/u7/deletion.test.ts`: exclusão completa com organizadores (só ela, com outros membros, dona), cartões, convites, rendas e totais compartilhados iguais (BR21.19); dois pedidos simultâneos (NFR9.30); falha no meio sem apagar nada; ação de outro aparelho antes e depois (BR21.17).
- [x] Rodar `npx vitest run --project unit src/account src/testing` e `npx vitest run --project integration tests/integration/u7/repositories.test.ts tests/integration/u7/deletion.test.ts`.
- Histórias: US1.3, US1.6, US6.2, US6.3. Regras: BR21.3–BR21.5, BR21.9, BR21.14, BR21.17–BR21.20, BR21.24, BR21.25.

### Step 8 — Servidor: proxy, ações e rotas

- [x] `src/proxy.ts`: lê `session_meta` antes de qualquer renovação; mais de 720 h faz `signOut` local e vai a `/entrar`; sem cookie, busca o aceite e grava o cookie; aceite pendente leva a `/antes-de-comecar`; regrava `lu` no máximo a cada hora; `/antes-de-comecar`, `/nova-senha` e `/perfil/privacidade` entram nas listas de páginas (security-design §2 e §9, BR21.4, BR21.12).
- [x] T1 (`src/app/(auth)/`): caixa de aceite no formulário de criar conta, com os links abrindo o texto por cima; `signUp` grava o `SignupAcceptance` no `user_metadata` (BR21.1, BR21.2); botão "Entrar com Google"; link "Esqueci minha senha" levando o email sem passar pela URL (BR21.20).
- [x] Rotas novas:
  - `/auth/google` (início PKCE) e `/auth/google/retorno` (BR21.6–BR21.8);
  - `/recuperar-senha` (T2), `/auth/recuperar` (página com "Continuar" e POST com `verifyOtp` e o marcador) e `/nova-senha` (salvar, `signOut` dos outros aparelhos, "Senha alterada.") (BR21.9–BR21.11);
  - `/antes-de-comecar` com "Continuar", "Sair", "Excluir minha conta" e "Não quero criar a conta" (F3);
  - `/auth/sair` (apaga os cookies e vai a `/entrar`);
  - `/politica-de-privacidade` e `/termos-de-uso`, públicas e estáticas;
  - `/perfil/privacidade` (BR21.14);
  - `/api/saude/config`, com `HEALTH_CHECK_TOKEN`, responde só "ok" ou "indisponível" (cicd-pipeline).
- [x] Ações do Perfil: Tema (cookie `theme`), Sair (`signOut` local, apaga os cookies e `session_meta`) e Excluir conta (BR21.13, BR21.15–BR21.18). `src/app/layout.tsx` lê `theme` no servidor e aplica a classe antes da primeira pintura.
- [x] `src/app/auth/confirmar/`: a ativação usa o `SignupAcceptance` pelas regras do Step 7.
- [x] Registros `auth.*`, `policy.accept`, `account.give_up` e `account.delete` com duração, sem email, nome, identificador, código ou link (NFR13.15).
- [x] Testes de unidade dos handlers e do proxy (`src/proxy.test.ts`, handlers de cada pasta) e `tests/integration/u7/server.test.ts`: retorno do Google com identidade Google criada no Auth local (mesmo `personId`, aceite do formulário ignorado), confirmação com aceite atual e antigo, recuperação (link gasto no "Continuar", "já foi usado" e "expirou"), troca de senha encerrando os outros aparelhos, "Não quero criar a conta" e a resposta igual do pedido de recuperação.
- [x] Rodar `npx vitest run --project unit src/proxy.test.ts "src/app/(auth)" src/app/auth "src/app/(app)/perfil" src/app/api/saude` e `npx vitest run --project integration tests/integration/u7/server.test.ts tests/integration/u7/live-session.test.ts`.
- Histórias: US1.2, US1.3, US1.4, US1.6, US6.2, US6.3. Regras: BR21.1–BR21.25.

### Step 9 — Telas e componentes

- [x] `src/ui-kit/LegalDocumentDialog/` (texto por cima, foco devolvido ao link), `src/ui-kit/PolicyAcceptance/` (caixa com os dois links e o erro ligado por `aria-describedby`), `src/ui-kit/ThemeSelector/` (`RadioGroup` com rótulo) e `src/ui-kit/DeleteAccountDialog/` (sobre o `ConfirmDialog`, "Digite EXCLUIR para confirmar", "Excluindo…", erro com o foco no botão) (NFR8.7).
- [x] Telas: "Antes de começar", T2, "Continuar" da recuperação, "Criar nova senha", Privacidade e dados e os itens de Perfil da U7, com as mensagens de `functional-spec.md`.
- [x] Testes de componentes e telas ao lado de cada pasta, de 5 a 8 por componente.
- [x] Rodar `npx vitest run --project unit src/ui-kit/LegalDocumentDialog src/ui-kit/PolicyAcceptance src/ui-kit/ThemeSelector src/ui-kit/DeleteAccountDialog "src/app/(auth)" "src/app/(app)/perfil" src/app/antes-de-comecar`.
- Histórias: US1.2, US1.3, US1.6, US6.2, US6.3. Regras: BR21.1, BR21.2, BR21.14–BR21.16, BR21.22.

### Step 10 — Operação e esteira

- [x] `scripts/backup.sh`: retenção por data de 35 dias, inclusive dos arquivos da lista de exclusões, e exportação criptografada de `app.account_deletion_log` (NFR12.2, NFR12.3).
- [x] `scripts/ops-redelete.ts` e o script `ops:redelete` no `package.json`, rodando `redelete-accounts` com o código do servidor (security-design §11).
- [x] `tests/integration/u7/restore.test.ts`: backup, exclusão, restauração e `ops:redelete`, com a lista do banco atual e com o arquivo exportado; a pessoa e os dados dela não existem ao final e os totais dos compartilhados ficam iguais (NFR12.3).
- [x] `scripts/check-auth-config.mjs`: lista fechada de campos da API de gerenciamento, sem imprimir a resposta nem ler campos com segredo; `scripts/check-auth-config.test.mjs` com uma resposta simulada (cicd-pipeline).
- [x] `.github/workflows/ci.yml`: `SESSION_META_SECRET` na lista de nomes procurados no pacote do navegador. `.github/workflows/deliver.yml`: conferência do Auth antes das migrações; gatilho `workflow_dispatch` com `skip_auth_config_check` e motivo obrigatório; na etapa 7, as páginas legais, o retorno do Google sem código, `/api/saude/config` e o redirecionamento do Google. Novo `.github/workflows/auth-config.yml`: semanal, um job para produção e outro que dispara o workflow em `develop` para homologação.
- [x] `docs/operacao/`: `ambientes.md` (Auth, Google, modelo de recuperação, variáveis novas), `segredos.md`, `backup.md` (restauração com `ops:redelete`), `volta-atras.md` (saída de emergência e `cron.unschedule`), `observabilidade.md` (seção U7 da consulta diária) e um novo `liberacao.md` com a lista de verificação de liberação (login real pelo Google, tela de consentimento "Em produção", revisão dos textos v1, configuração de produção, restauração testada).
- [x] Rodar `npx vitest run --project integration tests/integration/u7/restore.test.ts` e `node --test scripts/check-auth-config.test.mjs`.
- Requisitos: NFR4.7, NFR12.2, NFR12.3, NFR13.16, NFR14.8, NFR14.15, NFR14.16.

### Step 11 — Ponta a ponta

- [x] `e2e/u7/signup-acceptance.spec.ts`: criar conta sem e com a caixa marcada, confirmar e chegar ao Início com o aceite gravado.
- [x] `e2e/u7/before-you-start.spec.ts`: versão nova leva a "Antes de começar"; "Não quero criar a conta" para quem não ativou.
- [x] `e2e/u7/recovery.spec.ts`: pedir link, abrir pelo capturador local, "Continuar", salvar, reusar o link ("já foi usado").
- [x] `e2e/u7/session.spec.ts`: Sair e voltar sem ver dados; outro contexto continua conectado.
- [x] `e2e/u7/delete-account.spec.ts`: excluir com organizador compartilhado; o outro membro vê o ex-membro e os totais iguais.
- [x] `e2e/u7/a11y-keyboard.spec.ts`: axe em T1, "Antes de começar", T2, "Criar nova senha", Perfil e o diálogo de exclusão; criar conta com aceite, trocar o tema e excluir a conta só com o teclado (NFR8.7).
- [x] Rodar `npx playwright test e2e/u7`.
- Histórias: US1.3, US1.4, US1.6, US6.2, US6.3.

### Step 12 — Resumo

- [x] Escrever `code-summary.md` com o que foi construído, os comandos reais e os ajustes 1 a 5 que de fato se aplicaram.

## Rastreabilidade

| História | Passos |
|---|---|
| US1.2 Entrar com Google | 8, 9 |
| US1.3 Recuperar a senha | 3, 4, 7, 8, 9, 10, 11 |
| US1.4 Sessão de 30 dias e Sair | 3, 5, 6, 8, 11 |
| US1.6 Aceite da política e dos termos | 3, 6, 7, 8, 9, 11 |
| US6.2 Excluir minha conta | 3, 4, 6, 7, 8, 9, 10, 11 |
| US6.3 Privacidade e dados | 6, 7, 8, 9, 11 |

## Assumptions

- `recovery_link_use` (Step 3) não é pedida por um requisito, mas pelo desenho NFR (`security-design.md` §5): é o único jeito de mostrar "Este link já foi usado" separado de "Este link expirou" (BR21.10), já que o provedor devolve o mesmo erro. Guarda só um hash e a data, por 2 dias.
- `private.job_run_log` (Step 3) vem do desenho de observabilidade: as tarefas do pg_cron não passam pelo registrador da aplicação, e a consulta diária precisa saber quando cada uma rodou e quanto removeu.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A), em vez de TDD ou de uma cadência mista para as regras de acesso.\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso (Q6). O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:12cf4f2fabeb377efd2d8d2258270351f6c975c791a704c65070b41a1b2f3102",
  "contract_sha256": "sha256:2f74a3133f22e1a1dc327aab3a0fc6b17e6c0cea5db1de02f4cc4be2ea3a353a"
}
```
