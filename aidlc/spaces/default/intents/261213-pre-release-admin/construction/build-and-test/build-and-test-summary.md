# Resumo do Build and Test: ajustes antes da primeira subida e painel administrativo

## Estado geral

**Tudo verde na execução 2, depois do Loop-back 1:**

- tipos, lint e formatação estão limpos, e o build passou;
- unidade + integração: 3.756 de 3.756, com 86,66% de linhas;
- ponta a ponta: 131 de 131, no Chromium.

A execução 1 tinha quebrado 6 testes de integração que já existiam. Eles fixavam fatos que a migração nova mudou. O Loop-back 1 os atualizou sem afrouxar nenhuma conferência e acrescentou ao `backup.md` o passo de cadastrar o administrador de novo depois de uma restauração (`test-results.md`).

Pré-requisitos: Node e npm, Docker com o Supabase local (`npm run db:start`). Esta entrega traz uma migração nova e nenhuma dependência ou variável de ambiente nova.

## Tipos de teste

- Estratégia `Minimal`, então esta etapa não gerou instruções extras de teste. Os comandos da entrega estão em `../code-generation/unit-test-instructions.md`.
- Rodaram as três camadas do projeto:
  - **unidade e componentes:** Vitest, no Node e no jsdom;
  - **integração:** Vitest, contra o Supabase local com todas as migrações reaplicadas do zero;
  - **ponta a ponta:** Playwright, no Chromium emulando o Pixel 7, com o axe.

## Cobertura esperada

O piso do projeto é de 80% de linhas na suíte de unidade + integração (`vitest.config.ts`); o resultado foi 86,66%. Esta entrega não tem unidades, então não há piso por unidade. Nenhum limite foi alterado.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| T-COV | `vitest.config.ts` `thresholds.lines`; `team.md` › Testing Posture › Cobertura | ≥ 80% de linhas (unidade + integração) | 86,66% | `npx vitest run --coverage`, saída 0 (`test-results.md`, execução 2) | build-and-test | Met |
| T-SUITE | `org.md` e `team.md` › Testing Posture; NFR5 | todas as suítes verdes | 3.756 de 3.756; 131 de 131 | `test-results.md`, execução 2 | build-and-test | Met |
| T-CI | `team.md` › Testing Posture (o CI roda os testes antes do merge) | testes no CI antes do merge | o plano não roda CI Pipeline | `aidlc-state.md` (ci-pipeline SKIP) | (nenhuma) | N/A: o plano não roda CI Pipeline |
| T-STATIC | `team.md` › Code Style | tipos, lint e formatação sem erro; build | os três limpos nos arquivos do repositório; `next build` com saída 0 | `npm run typecheck`, `npm run lint`, `prettier --check .`, `npm run build` | build-and-test | Met |
| NFR1 | `requirements.md` NFR1 | funções restritas, RLS forçado, privilégios revogados, 404 para não administrador | conferido | `tests/integration/admin/admin-insights.test.ts` (Node, contra o Postgres local); `e2e/admin/admin.spec.ts` (Chromium pelo Playwright) | build-and-test | Met |
| NFR2 | `requirements.md` NFR2 | nenhum dado de pessoa nas respostas e na série | nenhuma chave de pessoa | `admin-insights.test.ts` | build-and-test | Met |
| NFR3 | `requirements.md` NFR3 | painel ≤ 1 s no p95 com o volume de referência; tarefa ≤ 30 s | abaixo dos dois limites | `admin-insights.test.ts` (volume da U4: 36 meses, 1.000 organizadores) | build-and-test | Met |
| NFR4 | `requirements.md` NFR4 | 0 violações do axe; `1.234`, uma casa decimal, `dd/mm/aaaa` | 0 violações; formatos conferidos | `e2e/admin/admin.spec.ts` (Chromium pelo Playwright); `format.test.ts` (Node) | build-and-test | Met |
| NFR5 | `requirements.md` NFR5 | um teste por requisito; suíte verde; piso de 80% | sim; verde; 86,66% | as linhas T-SUITE e T-COV; `cross-unit-traceability.md` | build-and-test | Met |
| NFR6 | `requirements.md` NFR6 | migração só acrescenta e funciona sobre os dados que existem | os testes de migração das unidades anteriores passam com ela aplicada por cima | `u6-savings` e `u7-benefits/migration.test.ts`; a integração inteira reaplica todas as migrações do zero | build-and-test | Met |

## Prontidão

| Aspecto | Estado |
| --- | --- |
| Build | pronto |
| Testes | prontos: todas as suítes verdes e o piso atendido |
| Publicação | pronta para o pull request em `develop`. O CI e a entrega de homologação aplicam a migração e conferem de novo. |

## Pendências e limites conhecidos

1. **Convites enviados:** a série pode contar menos convites quando alguém convida entre 21:00 e 03:00 de Brasília, porque o contador diário é apagado no primeiro convite do dia UTC seguinte. Você aceitou isso na aprovação do código, e o limite está escrito em `docs/operacao/admin.md`.
2. **`/admin` sem sessão** leva a "Entrar", como as outras telas do app. Só uma conta logada que não é administradora recebe 404. Também foi aceito na aprovação do código.
3. **Administrador em cada ambiente:** depois da primeira publicação, cadastre a sua conta em homologação e, depois da promoção, em produção, pelo SQL de `docs/operacao/admin.md`. Depois de restaurar um backup, cadastre de novo.
4. **`.ux-review/`:** são arquivos seus, fora do git, e o `format:check` local os acusa. O CI não os vê.
