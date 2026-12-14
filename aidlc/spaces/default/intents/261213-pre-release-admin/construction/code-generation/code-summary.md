# Resumo do código: ajustes antes da primeira subida e painel administrativo

Intenção `261213-pre-release-admin`, escopo express, sem unidades. Construído na branch `feature/pre-release-admin`, criada a partir de `origin/develop` (com os PRs #16 e #17), seguindo os 14 passos do plano aprovado, na ordem test-after do time: cada camada implementada e, logo em seguida, com os seus testes escritos e rodados.

## O que foi construído

- **Rotas protegidas (FR1):** `/cartoes` (com `/cartoes/<id>/fatura`), `/investimentos` e `/admin` entraram em `PROTECTED_PREFIXES` do `proxy`. Elas passam a exigir sessão, a conferir o aceite em vigor (levando a "Antes de começar"), a encerrar a sessão parada há mais de 30 dias e a marcar as Server Actions com o aceite pendente.
- **Banco (FR2, FR3, FR4, NFR1, NFR2, NFR6):** a migração nova `20261213120000_admin_insights.sql`, que só acrescenta:
  - `private.admin` (pessoa e data, sem email; `on delete cascade` a partir de `app.user_profile`);
  - `private.daily_metric` (dia, nome do número, contagem e momento da gravação; chave `(day, metric)`, lista fechada de nomes, contagem não negativa);
  - Row Level Security ligado e forçado e todos os privilégios revogados nas duas tabelas;
  - a `check` de `private.job_run_log` trocada por uma mais larga, com `record_daily_metrics`;
  - `private.metric_counts` (interna), `private.record_daily_metrics` (idempotente) e o agendamento `0 6 * * *` (03:00 de Brasília);
  - `app.admin_overview()` e `app.admin_series(30|90)`, `SECURITY DEFINER` com `search_path` fixo, que conferem `private.admin` no banco e falham com `insufficient_privilege` sem detalhe.
- **Módulo `src/admin-insights/`** (esqueleto do time):
  - `contracts/admin-insights-port.v1.ts` (`AdminInsightsPortV1` e os tipos do painel);
  - `infrastructure/admin-insights-repository.ts`, que chama as duas funções pela transação da pessoa, num savepoint, traduz `42501` em "não é administrador" e recusa qualquer janela fora de 30 e 90 dias antes do banco;
  - `domain/metrics.ts` (catálogo com rótulos em pt-BR, percentual de erros em décimos sem divisão por zero, série completada dia a dia com "sem registro");
  - `domain/format.ts` (`1.234`, `0,5%`, `dd/mm/aaaa`, horário de Brasília);
  - `application/get-admin-overview.ts` ("não encontrado" para quem não é administrador e o painel montado para o administrador).
- **Telas:**
  - `/admin`, com as seções "Funil", "Uso", "Saúde técnica" e "Série" (troca 30/90 por `?dias=90`), `notFound()` para quem não é administrador e `robots: noindex`;
  - os textos novos da página de apresentação (FR5);
  - o item "Enviar sugestão ou relatar problema" no Perfil, logo antes de "Sair" (FR6).
- **Dublê em memória:** `inMemoryAdminInsights` em `src/testing/in-memory.ts`, com os campos novos do store (`admins`, `dailyMetrics`, `requestMetrics`, `jobRuns`, `inviteCounts`).
- **Documentação:**
  - `docs/operacao/admin.md` (novo): cadastrar e tirar o administrador por SQL, o que cada número significa e o limite conhecido dos convites;
  - acréscimos em `liberacao.md`, `volta-atras.md` e `observabilidade.md`.

## Arquivos

### Criados

- `supabase/migrations/20261213120000_admin_insights.sql`
- `src/admin-insights/contracts/admin-insights-port.v1.ts`
- `src/admin-insights/infrastructure/admin-insights-repository.ts`
- `src/admin-insights/infrastructure/admin-insights-repository.test.ts`
- `src/admin-insights/domain/metrics.ts`
- `src/admin-insights/domain/metrics.test.ts`
- `src/admin-insights/domain/format.ts`
- `src/admin-insights/domain/format.test.ts`
- `src/admin-insights/application/get-admin-overview.ts`
- `src/admin-insights/application/get-admin-overview.test.ts`
- `src/app/_server/admin-use-cases.ts`
- `src/app/(app)/admin/page.tsx`
- `src/app/(app)/admin/AdminPanel.tsx`
- `src/app/(app)/admin/AdminPanel.test.tsx`
- `src/testing/admin-insights-double.test.ts`
- `tests/integration/admin/admin-insights.test.ts`
- `e2e/admin/admin.spec.ts`
- `e2e/admin/protected-routes.spec.ts`
- `docs/operacao/admin.md`

### Modificados

- `src/proxy.ts`
- `src/proxy.test.ts`
- `src/app/_landing/public-routes.ts`
- `src/app/robots.test.ts`
- `src/app/_landing/landing-content.ts`
- `src/app/_landing/LandingPage.test.tsx`
- `src/app/(app)/perfil/AccountItems.tsx`
- `src/app/(app)/perfil/AccountItems.test.tsx`
- `src/app/(app)/perfil/page.tsx`
- `src/testing/in-memory.ts`
- `e2e/landing/landing.spec.ts`
- `docs/operacao/liberacao.md`
- `docs/operacao/volta-atras.md`
- `docs/operacao/observabilidade.md`

Nenhuma dependência nova. Nenhuma variável de ambiente nova: `contato@orcabeto.com.br` não é segredo e fica no código. O piso de 80% de `vitest.config.ts` não foi tocado.

## Como rodar

Pré-requisito: o Supabase local de pé (`npm run db:start`).

```bash
npx vitest run --project unit src/admin-insights src/proxy.test.ts src/app/robots.test.ts src/app/_landing/LandingPage.test.tsx "src/app/(app)/admin" "src/app/(app)/perfil/AccountItems.test.tsx" src/testing
npx vitest run --project integration tests/integration/admin
npx playwright test e2e/admin e2e/landing/landing.spec.ts
```

Para cadastrar o administrador num ambiente, use o SQL de `docs/operacao/admin.md`.

## Resultados dos testes

| Comando | Resultado |
| --- | --- |
| Unidade e componentes (comando do plano) | 10 arquivos, 131 testes, todos passaram |
| Suíte de unidade inteira (`vitest --project unit`), para conferir que nada quebrou | 216 arquivos, 2.341 testes, todos passaram |
| Integração (`tests/integration/admin`, com todas as migrações reaplicadas do zero) | 1 arquivo, 23 testes, todos passaram |
| Ponta a ponta (`e2e/admin` e `e2e/landing/landing.spec.ts`) | 15 testes, todos passaram: 5 novos em `e2e/admin`, 2 novos em `landing.spec.ts` e os 8 que já existiam |
| `npm run typecheck` e `npm run lint` | Sem erro e sem aviso |
| `npm run format:check` | Acusa só `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`, arquivos sem commit que já estavam aqui antes desta entrega e não foram tocados |

### Testes novos de unidade e de componentes

| Arquivo | Testes |
| --- | --- |
| `admin-insights-repository.test.ts` | 21 |
| `metrics.test.ts` | 18 |
| `format.test.ts` | 6 |
| `get-admin-overview.test.ts` | 6 |
| `AdminPanel.test.tsx` | 7 |
| `admin-insights-double.test.ts` | 5 |
| `proxy.test.ts` | 20 novos: 5 casos para cada uma das 4 rotas |
| `robots.test.ts` | 1 novo |
| `AccountItems.test.tsx` | 3 novos |
| `LandingPage.test.tsx` | 2 novos e 3 ajustados aos textos novos |

### NFR3 (desempenho)

O teste de integração carrega o volume de referência da U4 (`arrangeBalanceVolume`: 36 meses, 1.000 organizadores de fundo), cadastra a pessoa medida como administradora e confere que:

- `app.admin_overview` fica abaixo de 1 s no p95 de 20 medidas, depois de 5 de aquecimento;
- `private.record_daily_metrics` termina em menos de 30 s.

Os dois passaram. O valor do p95 não aparece na saída do Vitest, porque o `console.info` do teste não é impresso.

### Não executados nesta etapa

Ficam para o Build and Test, conforme a instrução da etapa:

- a suíte de integração inteira;
- a suíte de ponta a ponta inteira;
- `npm run test:coverage`.

## Decisões e desvios do plano

1. **`src/app/_server/admin-use-cases.ts` e `AdminPanel.tsx`:** o plano não cita esses dois arquivos.
   - A composição segue o padrão das outras telas (`benefits-use-cases.ts`): abre a transação da pessoa, monta o caso de uso e registra a rota `admin.panel` só com o resultado e a duração.
   - `AdminPanel.tsx` é o componente que `AdminPanel.test.tsx`, do plano, testa. A `page.tsx` só lê a sessão, a janela e chama a composição.
2. **Onde ficam as listas de números:**
   - as listas fechadas (`FUNNEL_METRICS_V1`, `SERIES_METRICS_V1`) ficaram no contrato, porque o repositório precisa delas para validar a resposta;
   - os rótulos em pt-BR, e os nomes das tarefas em pt-BR (`jobLabel`), ficaram em `domain/metrics.ts`.
3. **`job_run_log` da tarefa nova:** o plano diz "com `ok` e a contagem de linhas gravadas em `removed = 0` e `pending = 0` no padrão atual". Ficou assim, documentado no comentário da função e em `observabilidade.md`:
   - `removed` guarda o número de linhas gravadas (9 numa execução normal, 0 numa repetida);
   - `pending` é sempre 0.
4. **Convites enviados (limite herdado da premissa):** o banco apaga o contador diário de convites (`private.invite_quota`, por dia UTC) no primeiro convite de um dia novo.
   - Por isso, o total do painel soma a série gravada e os contadores ao vivo dos dias depois da última gravação.
   - A tarefa das 03:00 de Brasília pode achar o contador de ontem já apagado se houver um convite entre 21:00 e 03:00. Nesse caso, os convites de ontem saem menores.
   - O limite está escrito em `docs/operacao/admin.md`. Para resolver, seria preciso guardar o contador antes de apagá-lo, mudando `private.take_invite_quota`, o que fica fora deste plano.
5. **`/admin` sem sessão:** como o plano põe `/admin` em `PROTECTED_PREFIXES`, quem não tem sessão é levado a "Entrar" pelo `proxy`, como em toda tela do app. Já quem tem sessão e não é administrador recebe 404. O FR3.1 também diz "logada ou não"; esse ponto fica para a sua decisão, caso o redirecionamento de quem não tem sessão incomode.
6. **"Ontem" no painel:** vem de `private.metric_counts` na hora, como o plano pede, e não da linha gravada.
7. **Cenário de integração:** usa um dia fixo de Brasília (14/07/2019), longe dos dados dos outros testes. Os totais são conferidos pela diferença antes e depois de semear.
8. **Item do Perfil:** "Enviar sugestão ou relatar problema" foi posto logo antes de "Sair", na mesma lista dos itens do Perfil.

## Loop-back 1

Volta do Build and Test (passo 15 do plano, NFR5 e NFR6). A migração nova mudou fatos que 5 testes de integração existentes fixavam. Os testes foram ajustados a esses fatos sem afrouxar nenhuma conferência; o código do app e a migração não mudaram.

### O que mudou

- `tests/integration/u7/jobs.test.ts`: a lista exata de tarefas agendadas passou a ter `record_daily_metrics` (`0 6 * * *`), e o teste deixou de dizer "four" ("schedules every job in UTC at the designed times"). A comparação continua exata.
- `tests/integration/u6-savings/migration.test.ts` e `tests/integration/u7-benefits/migration.test.ts`: o filtro de objetos das migrações posteriores reconhece só as 4 linhas que `20261213120000_admin_insights.sql` acrescenta ao retrato da estrutura, conferidas no banco local antes da escolha: as funções `app.admin_overview()`, `app.admin_series(integer)`, `private.metric_counts(date,date)` e `private.record_daily_metrics()`, pela assinatura exata (`ADDED_BY_ADMIN_INSIGHTS`). As tabelas novas ficam em `private`, fora do retrato. Um padrão por nome, como `metric`, também pegaria `private.record_metric`, que já existia, e por isso não foi usado. Na U7 o filtro só vale para "everything new belongs to Benefits"; "nothing ... changes or goes away" ficou como estava.
- `tests/integration/u7/restore.test.ts`: o `truncate` usa `cascade`, como o procedimento de `docs/operacao/backup.md`. Agora `private.admin` referencia `app.user_profile`, e é a única chave estrangeira do esquema `private`.
- `docs/operacao/backup.md`: o passo 3 da restauração diz que o `cascade` esvazia `private.admin`, que não entra no backup, e que o administrador é cadastrado de novo pelo SQL de `admin.md`; a restauração em produção ganhou o passo 7 (cadastrar o administrador de novo e conferir o `/admin`).

### Resultados

| Comando | Resultado |
| --- | --- |
| `npx vitest run --project integration` nos 5 arquivos afetados, mais `tests/integration/u6/repositories.test.ts` e `tests/integration/admin` | 6 arquivos, 50 testes, todos passaram |
| `npm run lint` e `npm run typecheck` | Sem erro e sem aviso |
| `npx prettier --check` nos arquivos alterados | Sem diferença |

`tests/integration/u6/repositories.test.ts` (a conferência do índice, NFR10.14) passou de novo. A suíte inteira com cobertura, o `next build` e a ponta a ponta inteira ficam para o Build and Test.
