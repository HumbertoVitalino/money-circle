# Resultados dos testes: ajustes antes da primeira subida e painel administrativo

## Execução 1 (2026-12-13)

### Build estático

| Comando | Saída | Resultado |
| --- | --- | --- |
| `npm run typecheck` | 0 | sem erro |
| `npm run lint` | 0 | sem erro e sem aviso |
| `npx prettier --check .` | 1 | acusa só `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`, arquivos seus fora do git; nenhum arquivo do repositório |

### Comandos de unidade da entrega

Rodados na Geração de Código (`../code-generation/code-summary.md`):

- unidade e componentes: 131 de 131;
- integração `tests/integration/admin`: 23 de 23;
- ponta a ponta `e2e/admin` e `e2e/landing/landing.spec.ts`: 15 de 15.

### Suíte inteira com cobertura (`npx vitest run --coverage`, unidade + integração)

**364 arquivos: 359 passaram e 5 falharam. 3.756 testes: 3.750 passaram e 6 falharam.**

O relatório de cobertura não vale nesta execução, porque houve testes falhando.

| Teste que falhou | Causa |
| --- | --- |
| `tests/integration/u7/jobs.test.ts` › "schedules the four jobs in UTC at the designed times" | O teste lista as quatro tarefas agendadas da U7 e compara a lista exata. A migração nova acrescenta a quinta, `record_daily_metrics` (`0 6 * * *`), e o teste não foi atualizado. |
| `tests/integration/u6-savings/migration.test.ts` › "everything new belongs to Savings" | O teste aplica as migrações seguintes e ignora os objetos das unidades posteriores pelo nome (`isOfLaterUnits`). A lista não conhece os objetos novos do painel (`admin_overview`, `admin_series` e afins), que aparecem como 4 linhas "novas" fora de Savings. |
| `tests/integration/u7-benefits/migration.test.ts` › "everything new belongs to Benefits" | A mesma causa, no teste da migração de VR/VA. |
| `tests/integration/u7/restore.test.ts` › os 2 testes de "restoring a backup does not bring deleted accounts back" | `cannot truncate a table referenced in a foreign key constraint`. O teste esvazia as tabelas do backup com `truncate` sem `cascade`, e agora `private.admin` referencia `app.user_profile`. O procedimento real de `docs/operacao/backup.md` usa `truncate auth.users, ... cascade`, que funciona, mas também esvazia `private.admin`. Como `private` não entra no backup, o administrador precisa ser cadastrado de novo depois de uma restauração, e a documentação não diz isso. |
| `tests/integration/u6/repositories.test.ts` › "reads the split total by its index (NFR10.14)" | Passou ao rodar sozinho, logo depois. É uma conferência de plano de consulta sob carga da suíte inteira; não toca em nada desta entrega. Precisa passar de novo na próxima execução completa. |

### Ponta a ponta inteira e `next build`

Não rodaram nesta execução: a suíte com cobertura falhou antes.

## Execução 2 (2026-12-13, depois do Loop-back 1)

### Build

| Comando | Saída | Resultado |
| --- | --- | --- |
| `npm run typecheck` | 0 | sem erro |
| `npm run lint` | 0 | sem erro e sem aviso |
| `npx prettier --check .` | 1 | acusa só os 2 arquivos de `.ux-review/`, que são seus e estão fora do git |
| `npm run build` | 0 | compilou; a rota nova `ƒ /admin` aparece na lista |

### Suíte inteira com cobertura (`npx vitest run --coverage`, unidade + integração)

**364 de 364 arquivos e 3.756 de 3.756 testes passaram. Nenhum foi pulado.**

| Cobertura | Valor |
| --- | --- |
| Linhas | **86,66%** (8.610 de 9.935); o piso é 80% |
| Comandos | 84,12% |
| Ramos | 79,86% |
| Funções | 83,72% |

Esta execução inclui os comandos de unidade e de integração de `../code-generation/unit-test-instructions.md`, então eles não rodaram de novo à parte.

### Ponta a ponta inteira (`npx playwright test`)

**131 de 131 passaram, em 7,8 minutos**, no Chromium (Playwright) emulando o Pixel 7, contra `next build` e `next start`. Inclui `e2e/admin/admin.spec.ts`, `e2e/admin/protected-routes.spec.ts` e `e2e/landing/landing.spec.ts`, com o axe.

### Rastreabilidade

`aidlc engine sensor-traceability --stage build-and-test`: passou, sem nenhum requisito descoberto (`cross-unit-traceability.md`).

Na primeira conferência, NFR5 e NFR6 apareceram como descobertos. O motivo era formal: o Loop-back 1 tinha posto vários caminhos num único campo `target` de `traceability.json`. Cada um voltou a ter um arquivo só, e os demais continuam listados em `code-summary.md`.

## Loop-Back Log

### Loop-back 1 — 2026-12-13T00:00:00Z

- **Diagnosis:** a migração `20261213120000_admin_insights.sql` mudou fatos que 5 testes de integração existentes fixam. Ela acrescenta a 5ª tarefa agendada, cria objetos que os filtros `isOfLaterUnits` de `u6-savings` e `u7-benefits` não conhecem, e cria a referência de `private.admin` a `app.user_profile`, que impede o `truncate` sem `cascade` do teste de restauração. A Geração de Código não atualizou esses testes. A falha de `u6/repositories` (índice) não se repetiu ao rodar sozinha.
- **Root-cause stage:** code-generation.
- **Planned fix:**
  - `tests/integration/u7/jobs.test.ts`: incluir `record_daily_metrics` (`0 6 * * *`) na lista e no nome do teste;
  - `tests/integration/u6-savings/migration.test.ts` e `tests/integration/u7-benefits/migration.test.ts`: reconhecer os objetos do painel administrativo em `isOfLaterUnits`;
  - `tests/integration/u7/restore.test.ts`: `truncate ... cascade`, como em `docs/operacao/backup.md`;
  - `docs/operacao/backup.md`: dizer que a restauração esvazia `private.admin` e que o administrador é cadastrado de novo (`admin.md`).
  
  Depois, rodar de novo a suíte inteira com cobertura, o `next build` e a ponta a ponta inteira.
- **Estimated impact:** esforço pequeno (4 testes e 1 documento); custo financeiro nenhum; risco baixo, sem mudança no código do app nem na migração.
