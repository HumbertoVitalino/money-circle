# Plano do código: ajustes antes da primeira subida e painel administrativo

## Summary

- Builds: proteção de `/cartoes` e `/investimentos`; painel `/admin` só para o administrador, com funil, uso, saúde técnica e série diária guardada no banco; textos da página; link de retorno no Perfil.
- Touches: `supabase/migrations/` (migração nova), `src/admin-insights/` (módulo novo), `src/app/(app)/admin/`, `src/proxy.ts`, `src/app/_landing/`, `src/app/(app)/perfil/`, `src/testing/in-memory.ts`, `tests/integration/admin/`, `e2e/admin/`, `docs/operacao/`.
- Tests: cerca de 30 testes novos (unidade, componentes, integração contra o Supabase local e ponta a ponta com axe), mais a suíte inteira verde.

Metodologia: test-after (Testing Contract do time). Cada camada é implementada e, logo em seguida, tem os seus testes escritos e rodados. Fonte: `inception/requirements-analysis/requirements.md`. O mapa do código está em `aidlc/spaces/default/codekb/money-circle/`.

## Passos

- [ ] **Step 1: Branch.**
  - Criar `feature/pre-release-admin` a partir de `origin/develop`, já com o merge dos PRs #16 e #17 (`git fetch origin` e depois `git switch -c feature/pre-release-admin origin/develop`).
  - Os registros do AI-DLC ainda sem commit vão junto.
  - Se o Git recusar por conflito, parar e perguntar.

- [ ] **Step 2: Executor de testes.**
  - Conferir que os comandos de `unit-test-instructions.md` rodam: `vitest` nos projetos `unit` e `integration`, e o Playwright.
  - O Supabase local deve estar de pé (`npm run db:start`).
  - Não entra nenhuma dependência nova.

- [ ] **Step 3: Banco, implementar (FR2, FR3.3 a FR3.8, FR4, NFR1, NFR2, NFR6).** Migração nova `supabase/migrations/<timestamp>_admin_insights.sql`. Ela só acrescenta: nada é apagado nem renomeado.
  - **`private.admin`** (FR2.1):
    - colunas `person_id` (chave, referência à pessoa de `app.user_profile` com `on delete cascade`, que atende o FR2.3 e mantém a regra de que só `app.user_profile` referencia `auth.users`) e `created_at`;
    - sem email.
  - **`private.daily_metric`** (FR4.1, FR4.4):
    - colunas `day` (`date`, o dia de Brasília), `metric` (`text`, com `check` na lista fechada de nomes do FR3.4 e de "gastos registrados"), `value` (`bigint`, `check >= 0`) e `recorded_at`;
    - chave `(day, metric)`.
  - **Proteção das duas tabelas** (NFR1): Row Level Security ligado e forçado, `revoke all` de `public`, `anon`, `authenticated` e `service_role`, no padrão de `private.job_run_log`.
  - **`private.job_run_log`:** a `check` de `job` passa a aceitar `record_daily_metrics` (FR4.2). A restrição é trocada por uma mais larga, que vale para as linhas que já existem.
  - **`private.metric_counts(p_from date, p_to date)`** (interna, sem `grant`): devolve, para cada dia de Brasília no intervalo, as contagens do funil (FR3.4) e de "gastos registrados", com as fontes e regras das premissas de `requirements.md`:
    - `auth.users` para cadastros;
    - `app.user_profile.activated_at` para contas ativadas;
    - `app.policy_acceptance` por `channel` para aceites;
    - `app.organizer` com `kind = 'shared'`;
    - `private.invite_quota` com `kind = 'app'` para convites enviados;
    - `app.membership` com `role = 'member'` em organizador compartilhado, por `joined_at`, para convites aceitos;
    - o primeiro `app.transaction` com `kind = 'expense'` de cada pessoa, sem ocorrências recorrentes e parcelas geradas pelo banco, para o primeiro gasto.
  - **`private.record_daily_metrics()`** (FR4.1, FR4.2): grava o dia anterior de Brasília em `private.daily_metric` com `on conflict do nothing`, de modo que rodar de novo não duplica nem muda a linha. Registra cada execução em `private.job_run_log`, com `ok` e a contagem de linhas gravadas em `removed = 0` e `pending = 0` no padrão atual. O sentido exato das colunas fica documentado no comentário.
  - **`cron.schedule('record_daily_metrics', '0 6 * * *', ...)`** (FR4.1): 03:00 de Brasília, antes de `cleanup_unactivated_users` (06:30 UTC).
  - **`app.admin_overview()`** (FR3.1, FR3.3 a FR3.6, FR3.8, NFR1):
    - `SECURITY DEFINER`, com `search_path` fixo;
    - confere `auth.uid()` em `private.admin` e, se não achar, falha com `insufficient_privilege` sem detalhe;
    - devolve um `jsonb` só de números: os totais do funil, ontem (por `private.metric_counts`), uso (ativos em 7 e 30 dias por lançamento registrado, gastos de ontem, pessoas com cartão, caixinha e VR/VA ativos), saúde (agregados de ontem em `private.request_metric` e a última linha de cada `job` em `private.job_run_log`) e o instante do cálculo;
    - `grant execute` só para `authenticated`.
  - **`app.admin_series(p_days int)`** (FR3.7, FR3.8): mesma conferência e mesmo `grant`. Aceita só 30 ou 90. Devolve por dia e por número o valor de `private.daily_metric`, ou a ausência dele, e a data da última gravação.

- [ ] **Step 4: Banco, testes de integração** (`tests/integration/admin/admin-insights.test.ts`, contra o Supabase local com as migrações reaplicadas do zero):
  - as duas tabelas negam leitura e escrita a `authenticated`, `anon` e `app_server`;
  - `app.admin_overview` e `app.admin_series` recusam quem não é administrador e aceitam quem é;
  - o resultado não tem nenhuma chave com identificador, nome, email ou valor em reais (NFR2);
  - as contagens batem com um cenário semeado: cadastro, ativação, aceite pelos dois canais, organizador compartilhado, convite enviado e aceito, primeiro gasto, e uma recorrência gerada que não conta;
  - `private.record_daily_metrics` é idempotente: duas execuções deixam as mesmas linhas, e a execução fica registrada em `job_run_log`;
  - a exclusão de conta tira a pessoa de `private.admin` (FR2.3);
  - `app.admin_series(7)` é recusado;
  - os dias sem gravação voltam como ausentes, não como zero.

- [ ] **Step 5: Acesso aos dados, implementar** (`src/admin-insights/`, no esqueleto do time):
  - `contracts/admin-insights-port.v1.ts` (`AdminInsightsPortV1`);
  - `infrastructure/admin-insights-repository.ts`, que chama as duas funções pela transação da pessoa (`withPersonTransaction`, o caminho 1 permitido pelo ESLint) e traduz `insufficient_privilege` em "não é administrador";
  - o dublê em memória em `src/testing/in-memory.ts`, que acompanha as funções novas (regra do time).

- [ ] **Step 6: Acesso aos dados, testes.**
  - `src/admin-insights/infrastructure/admin-insights-repository.test.ts`: a tradução do erro, o formato do retorno e a recusa a qualquer `days` fora de 30 e 90;
  - teste do dublê.

- [ ] **Step 7: Regras e caso de uso, implementar:**
  - `domain/metrics.ts`: o catálogo fechado de números, com os rótulos em pt-BR; o percentual de erros com uma casa; a série completada dia a dia com "sem registro" (FR3.7);
  - `domain/format.ts`: `1.234` e `dd/mm/aaaa` (NFR4);
  - `application/get-admin-overview.ts`: devolve "não encontrado" para quem não é administrador e, para o administrador, o painel montado.

- [ ] **Step 8: Regras e caso de uso, testes:**
  - `metrics.test.ts`, `format.test.ts` e `get-admin-overview.test.ts`, com o dublê;
  - os casos de borda: série vazia, dia faltando, nenhum pedido no dia (percentual sem divisão por zero) e não administrador.

- [ ] **Step 9: Rotas, implementar (FR1, FR3.1, FR3.2):**
  - `src/proxy.ts`: `"/cartoes"`, `"/investimentos"` e `"/admin"` entram em `PROTECTED_PREFIXES`;
  - `src/app/_landing/public-routes.ts`: `"/admin"` entra em `APP_PREFIXES` (o `robots.txt` de produção o bloqueia).

- [ ] **Step 10: Rotas, testes:**
  - `src/proxy.test.ts`, com casos iguais aos de `/vr-va` para `/cartoes`, `/cartoes/<id>/fatura`, `/investimentos` e `/admin`: aceite pendente leva a "Antes de começar"; sessão parada há mais de 30 dias é encerrada; sem sessão leva a "Entrar";
  - `src/app/robots.test.ts`: `/admin` bloqueado em produção.

- [ ] **Step 11: Telas, implementar:**
  - `src/app/(app)/admin/page.tsx` (FR3.1, FR3.3 a FR3.8, NFR4): componente de servidor que chama o caso de uso e usa `notFound()` para quem não é administrador. Tem as seções "Funil", "Uso", "Saúde técnica" e "Série", esta com a troca 30/90 por parâmetro de busca (`?dias=90`). Usa os componentes do UiKit, mobile primeiro, `data-testid` nos elementos de interação, sem link em nenhuma navegação. Metadados `robots: noindex`.
  - `src/app/_landing/landing-content.ts` (FR5.1, FR5.2): "Grátis durante o lançamento. Sem cartão de crédito."; a resposta nova de "Quanto custa?"; "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo" na privacidade e no FAQ; "dados financeiros guardados no Brasil" e "Grátis durante o lançamento" nas descrições e no `ogTagline`. Nada mais muda (FR5.3).
  - `src/app/(app)/perfil/AccountItems.tsx` e `page.tsx` (FR6): o item "Enviar sugestão ou relatar problema", um link `mailto:contato@orcabeto.com.br?subject=Sugest%C3%A3o%20ou%20problema%20no%20Or%C3%A7abeto`, sem nenhum dado da pessoa.

- [ ] **Step 12: Telas, testes:**
  - `src/app/(app)/admin/AdminPanel.test.tsx`: as seções, os números formatados, "sem registro" e o momento do cálculo;
  - `src/app/_landing/LandingPage.test.tsx`: os textos novos, ajustados aos de agora;
  - `src/app/(app)/perfil/AccountItems.test.tsx`: o link, o destino e o assunto, sem dado da pessoa;
  - **ponta a ponta:**
    - `e2e/admin/admin.spec.ts`: uma conta comum recebe 404 em `/admin`; uma conta cadastrada como administradora pelo dono do banco local vê as quatro seções, sem nenhuma violação do axe; não há link para `/admin` no Perfil nem na navegação;
    - `e2e/admin/protected-routes.spec.ts`: uma conta com aceite pendente que abre `/cartoes` e `/investimentos` cai em "Antes de começar".
  - Os textos da página e o link do Perfil entram em `e2e/landing/landing.spec.ts`, que já existe.

- [ ] **Step 13: Configuração de ambiente.**
  - Nenhuma variável nova.
  - `contato@orcabeto.com.br` não é segredo e fica no código.
  - A migração é aplicada pelo `deliver.yml`, como as outras.

- [ ] **Step 14: Documentação e rastreabilidade:**
  - `docs/operacao/admin.md` (novo, FR2.2): como cadastrar e tirar o administrador em cada ambiente, por SQL do dono do banco, achando a pessoa pelo email sem gravá-lo; o que o painel mostra e o significado de cada número (as premissas);
  - `docs/operacao/liberacao.md`: cadastrar o administrador de produção logo depois do primeiro merge em `main`, e conferir o `/admin`;
  - `docs/operacao/volta-atras.md`: a migração nova não é revertida, e o código volta pela Vercel;
  - `docs/operacao/observabilidade.md`: a tarefa `record_daily_metrics`;
  - `graphify update .`, `code-summary.md` e `traceability.json`.

- [x] **Step 15: Testes existentes que a migração nova afeta** (Loop-back 1 do Build and Test, NFR5, NFR6). Ajustar os testes que já existiam aos fatos novos, sem afrouxar nenhuma conferência:
  - `tests/integration/u7/jobs.test.ts`: a lista exata de tarefas agendadas passa a ter `record_daily_metrics` (`0 6 * * *`), e o nome do teste deixa de dizer "four";
  - `tests/integration/u6-savings/migration.test.ts` e `tests/integration/u7-benefits/migration.test.ts`: `isOfLaterUnits` reconhece os objetos criados por `20261213120000_admin_insights.sql`, e só eles;
  - `tests/integration/u7/restore.test.ts`: o `truncate` usa `cascade`, como o procedimento de `docs/operacao/backup.md`;
  - `docs/operacao/backup.md`: a restauração esvazia `private.admin`, que não entra no backup, e o administrador é cadastrado de novo pelo SQL de `admin.md`;
  - rodar os 5 arquivos de teste afetados, mais `tests/integration/u6/repositories.test.ts`, e atualizar `code-summary.md` e `traceability.json`.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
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
  "input_sha256": "sha256:659eeafd0f30d494769a14c4e83a9b19b2edf307f334337a60dc7f241f6e15b0",
  "contract_sha256": "sha256:f7beb30365b91b6647b1c452d04cc9a4d3acdc03e181f7afd85dbbebd4e5fd9a"
}
```
