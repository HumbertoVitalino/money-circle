# Plano de Código — U3 Organizadores compartilhados (`u3-organizers`)

## Summary

- Builds: criar e trocar de organizador compartilhado, convidar por email (enviar, reenviar, cancelar, aceitar), a aba Membros, sair, remover, apagar o organizador, o autor nos lançamentos e a reação à exclusão da conta.
- Touches: `src/organizers/`, `src/ledger/` (contagem), `src/platform/` (lista de funções do servidor, limitador, registrador, eventos, email), `src/app/` (seletor, Membros, convite, faixa na entrada, `/api/saude/email`), duas migrações, `supabase/config.jsonc`, `scripts/local-env.mjs`, `.env.example`, `docs/operacao/`, `package.json` (Nodemailer), `tests/integration/u3/` e `e2e/u3/`.
- Tests: cerca de 95 testes: cerca de 35 de unidade, 15 de componentes e telas, 38 de integração contra o Supabase local e 7 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u3-organizers/functional-design/` (`entities.md`, `rules.md` BR9.1–BR13.3, `functional-spec.md` F1–F10).
- NFR: `construction/u3-organizers/nfr-requirements/` e `nfr-design/`, com `security-design.md` como fonte das políticas e das funções restritas.
- Infraestrutura: `construction/u3-organizers/infrastructure-design/`, com a migração de `membership` em quatro passos, o SMTP local e a conferência de SMTP.
- Contratos: `inception/contract-design/contract-summary.md`.
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md`.

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependência nova:** `nodemailer` (e os tipos dele), decidida em `tech-stack-decisions.md`.

## Ajustes ao desenho, a partir das revisões

1. **Contadores de envio.** `private.take_invite_quota` só incrementa quando os três limites cabem. Um pedido recusado não consome a cota da pessoa nem a da aplicação, e o contador da aplicação conta só envios aceitos. Colunas: `key_hash`, `kind` (`person`, `invitation` ou `app`), `window_start`, `count`. Janelas: 24 h para pessoa e aplicação, 10 min para convite. Contadores com janela vencida são apagados na mesma função.
2. **Apagar o Pessoal.** `app.delete_organizer` só apaga um compartilhado, pela dona. A exclusão da conta usa `app.delete_sole_organizer_on_account_deletion`. Essa função exige a marca da transação `app.account_deleting`, gravada só pela reação a `AccountDeleted` com `set_config(..., true)`, igual ao `auth.uid()`. O teste de segurança chama a função sem a marca e espera a recusa.
3. **Troca de posse.** Numa só função, primeiro rebaixa a dona atual a membro e depois promove o membro ativo mais antigo, para o índice único parcial de dona não ser violado no meio.
4. **Índices.** Os índices que a U1 já tem em `membership` ficam; a migração só cria os que faltam e diz isso no comentário.
5. **Convite.** Restrição `expires_at <= sent_at + 7 dias`. O aceite exige perfil ativado (`activated_at` preenchido).
6. **Falhas de envio na métrica.** `invitation.email_failed` vai para `private.request_metric` como rota, com resultado `email_failed`. O tipo do erro do SMTP fica só no registro estruturado, porque a métrica não tem campo para ele.
7. **Catálogo de eventos.** `src/platform/events/catalog.asyncapi.yaml` passa a dizer a ordem da U3: publicar `OrganizerDeleted` antes de apagar participações e o organizador.

## Passos

### Step 1 — Estrutura e configuração

- [x] Instalar `nodemailer` e `@types/nodemailer` com o npm.
- [x] Habilitar `smtp_port: 54325` em `supabase/config.jsonc`.
- [x] Fazer `scripts/local-env.mjs` gravar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `INVITE_FROM` e `HEALTH_CHECK_TOKEN` locais.
- [x] Acrescentar os mesmos nomes ao `.env.example`, sem valores.
- [x] Criar `tests/integration/u3/` e `e2e/u3/`.
- Regras: NFR4.6.

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/organizers` e ver os testes da U1 verdes antes de mudar o código.

### Step 3 — Banco

- [x] Em `src/platform/db/schema.ts`, declarar as colunas novas de `membership` (`display_name`, `ended_at`, `person_id` opcional), a tabela `invitation` e os índices; gerar a migração com `npm run db:generate`.
- [x] Escrever à mão a migração `u3_organizers_security`:
  - preenchimento de `display_name`, gatilho de cópia do nome e restrições de `active` e `ended`, nesta ordem;
  - índice único parcial de dona ativa;
  - Row Level Security ligado e forçado em `invitation`, com as políticas e os privilégios por coluna;
  - as funções `app.*` restritas, com os ajustes 2 e 3;
  - `private.invitation_preview` e `private.take_invite_quota`, com o ajuste 1;
  - a tabela `private.invite_quota`;
  - a restrição de `expires_at`.
- Histórias: US4.1–US4.8, US6.2. Regras: BR9.1, BR10.x, BR11.x, BR12.x, BR13.x.

### Step 4 — Testes do banco

- [x] `tests/integration/u3/rls.test.ts`: não membro e membro sem o papel em `organizer`, `membership` e `invitation`, nas quatro operações (NFR3.14).
- [x] `tests/integration/u3/functions.test.ts`: cada função restrita como dona, membro, não membro e sem sessão, incluindo apagar o Pessoal sem a marca (NFR3.13).
- [x] `tests/integration/u3/migration.test.ts`: participações existentes sem nome ganham o nome; a inserção antiga sem nome continua funcionando (NFR9.x, infraestrutura).
- [x] `tests/integration/u3/concurrency.test.ts`: aceite duplo, convite duplo, encerramento duplo, dona única e envios em paralelo acima do limite (NFR3.16, NFR9.14).
- [x] Rodar `npx vitest run --project integration tests/integration/u3`.

### Step 5 — Repositórios e adaptadores

- [x] Repositórios de organizador, participação e convite em `src/organizers/infrastructure/`, chamando as funções restritas.
- [x] `src/organizers/infrastructure/invitation-mailer.ts`: adaptador SMTP com prazo de 5 s e `verify`.
- [x] `src/ledger/infrastructure/transaction-repository.ts`: `countOrganizerTransactions`.
- [x] `src/platform/db/server-call.ts`: as duas funções novas na lista fechada.
- [x] `src/platform/rate-limit/`: a ação `invite_open`.

### Step 6 — Testes dos repositórios e adaptadores

- [x] `tests/integration/u3/repositories.test.ts`: seletor com índice e até 300 ms com 20 organizadores; apagar com 5.000 lançamentos em até 5 s (NFR1.8, NFR1.11, NFR10.7).
- [x] `src/organizers/infrastructure/invitation-mailer.test.ts`: falha, demora e conteúdo do email (só nome de quem convidou, organizador e link).
- [x] `tests/integration/u3/mail.test.ts`: envio real ao capturador local, lido por `tests/support/mail.ts`.
- [x] Rodar esses testes.

### Step 7 — Regras e casos de uso

- [x] `src/organizers/domain/`: nome do organizador, papéis, estados do convite e da participação, código do convite (32 bytes, SHA-256).
- [x] `src/organizers/application/`: criar, trocar e apagar organizador; convidar, reenviar, cancelar, abrir e aceitar; sair e remover; limpeza de convites vencidos; `listActiveMembers` e `getMembershipLabels` (só ids do organizador).
- [x] `src/organizers/application/on-account-deleted.ts` e o assinante "Organizers (U3)" de `AccountDeleted` em `registry.ts`, com `UNITS_WITH_SUBSCRIBERS` incluindo `U3`.
- [x] Publicação de `OrganizerCreated` (shared), `OrganizerDeleted` e `MembershipEnded`, na ordem do desenho.
- [x] Ajuste 7 no catálogo de eventos.

### Step 8 — Testes das regras e dos casos de uso

- [x] Testes de unidade de cada regra e caso de uso, com não membro e membro sem o papel em cada um (BR11.1, BR13.1), limite de envio e falha de email (BR10.7, BR10.9).
- [x] `on-account-deleted.test.ts` e ajustes em `bus.test.ts` e `catalog.test.ts`.
- [x] `tests/integration/u3/account-deleted.test.ts`: publica `AccountDeleted` pelo mecanismo da U1 e confere Pessoal apagado, posse transferida, ex-membro sem dados e convites apagados (BR12.2, NFR7.7, NFR7.9).
- [x] Rodar os testes de unidade da U3.

### Step 9 — Servidor

- [x] Composição dos casos de uso em `src/app/_server/organizer-use-cases.ts`.
- [x] Ações do servidor do seletor, da aba Membros e dos diálogos, com validação de entrada, origem, registro e métrica (NFR13.8, NFR13.9, NFR14.4).
- [x] Rota `/convite/[codigo]`: grava o cookie, responde com `Referrer-Policy: no-referrer` e `Cache-Control: no-store`, e redireciona para `/convite`.
- [x] Rota `/convite`: prévia sem sessão e aceite com sessão; `next` no endereço de volta do cadastro.
- [x] Rota `/api/saude/email`, protegida por `HEALTH_CHECK_TOKEN`.
- [x] Autor na lista do mês por `getMembershipLabels` (BR11.6).

### Step 10 — Testes do servidor

- [x] `tests/integration/u3/server.test.ts`: origem, sessão, entrada inválida, cookie, cabeçalhos da rota de convite, `/api/saude/email` com e sem token, métricas sem dados pessoais.
- [x] Rodar esses testes.

### Step 11 — Telas

- [x] OrganizerSwitcher no topo, com criar organizador e o estado vazio.
- [x] Aba Membros (T12), com convidar, reenviar, cancelar, sair, remover e apagar, e o ConfirmDialog com a contagem.
- [x] Faixa "Rafa convidou você para Casa" na entrada (T1) e as telas de convite vencido, inválido e de outro email.
- [x] Autor e "ex-membro" na TransactionRow dos compartilhados.
- [x] `data-testid` em todos os controles (NFR8.3).

### Step 12 — Testes das telas e ponta a ponta

- [x] Testes de componente do seletor (20 organizadores), da aba Membros (50 membros) e dos diálogos (NFR10.8).
- [x] `e2e/u3/invite.spec.ts`: convidar, ler o email no capturador, aceitar com outra conta, ver no seletor; outro email; convite vencido.
- [x] `e2e/u3/members.spec.ts`: sair, remover, apagar e o autor "ex-membro".
- [x] `e2e/u3/switch.spec.ts`: trocar de organizador em até 1 s e registrar no compartilhado em três ações (NFR1.9, NFR2.3).
- [x] `e2e/u3/a11y-keyboard.spec.ts`: axe sem violação AA e o fluxo só com teclado.
- [x] Rodar os testes de componente e `npx playwright test e2e/u3`.

### Step 13 — Configuração e documentação de operação

- [x] Atualizar `docs/operacao/segredos.md`, `ambientes.md` (seção 6) e `observabilidade.md` com o SMTP na Vercel, o `HEALTH_CHECK_TOKEN`, as consultas de `invitation.email_failed` e do contador de convites.
- [x] Acrescentar a conferência de SMTP à etapa 7 do `deliver.yml`.
- [x] Rodar `npm run verify` inteiro e conferir que os testes da U1 e da U2 continuam verdes e o piso de 80% se mantém.

### Step 14 — Documentação e rastreabilidade

- [ ] `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Fora deste plano

- O saldo no seletor (U5), a exclusão da conta pela tela (U7) e a limpeza dos lançamentos (U4).
- A escolha do provedor de email e o cadastro das variáveis na Vercel (B1).
- Renomear organizador e transferir a posse pela tela.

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
