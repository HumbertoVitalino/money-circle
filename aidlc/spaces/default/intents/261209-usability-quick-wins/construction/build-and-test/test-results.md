# Resultados de build e testes — Pacote de usabilidade (valor rápido)

## Rodada 1 (2026-12-10)

Branch `feature/usability-quick-wins`, árvore de trabalho sem commit. Banco: Supabase local no Docker. Navegador: Chromium do Playwright, emulando um Pixel 7.

| Etapa | Comando | Resultado |
|---|---|---|
| Tipos | `npx tsc --noEmit` | Passou (código 0) |
| Lint | `npx eslint . --max-warnings=0` | Passou (código 0) |
| Formatação | `npx prettier --check .` | Código 1, só por `.ux-review/b-first-use.spec.ts` e `.ux-review/d-shared.spec.ts`, seus arquivos não rastreados que ficam fora do PR. O que entra no PR está formatado. |
| Unidade e integração com cobertura | `npx vitest run --coverage` | 3 rodadas, todas com código 1. Veja abaixo. |
| Unidade deste trabalho | os comandos de `unit-test-instructions.md` | Passaram. `PanelQuickAdd.test.tsx` sozinho: 7 de 7. |
| Ponta a ponta | `npx playwright test` (com build novo) | **100 de 100 passaram** (6,6 min), incluindo os 3 testes de `e2e/usability/quick-wins.spec.ts` com o axe |
| Lighthouse | `node scripts/lighthouse-dashboard.mjs` | Passou. Medianas de LCP abaixo do limite de 3000 ms: painel 826 ms; fatura 822 ms (dono) e 766 ms (convidada) |

### As três rodadas com cobertura

- **Rodada 1:** 3148 testes passaram e 1 falhou, em 2 arquivos.
  - O teste que falhou é o de `src/app/(app)/painel/PanelQuickAdd.test.tsx`: `findByTestId("quick-add-context")` passou do tempo de 1 s.
  - O outro arquivo é `tests/integration/u7/restore.test.ts`, que falhou fora deste trabalho: o `openssl` não está no PATH do PowerShell. Pelo Git Bash, que tem o `/mingw64/bin/openssl`, ele passou (4 de 4).
- **Rodada 2:** pelo PowerShell; só `restore.test.ts` falhou, pelo mesmo `openssl`. `PanelQuickAdd` passou.
- **Rodada 3:** pelo Git Bash; 3152 testes passaram e 1 falhou, de novo o de `PanelQuickAdd.test.tsx`, em "opens in the organizer of the last record on this device, Casa".

**Cobertura:** o número não pôde ser lido. A rodada com uma falha não chegou a um relatório utilizável, então o piso de 80% fica para a próxima rodada.

### Diagnóstico

O teste novo do "+" do painel é instável sob carga.

- O `PanelQuickAdd` só carrega o `QuickAdd` no primeiro toque, com `next/dynamic` (de propósito, pela NFR2).
- No teste, o primeiro toque espera o import dinâmico do módulo. Na suíte inteira, com instrumentação de cobertura, ele passa de 1 s, que é o limite padrão do `findBy`.
- A Início não tem esse problema: ela pré-carrega o formulário depois de abrir.
- A causa está no código de teste gerado, não no app. O app se comportou como deveria nos e2e, no Chromium.

## Loop-Back Log

### Loop-back 1 — 2026-12-10T03:58:00Z

- **Diagnosis:** `src/app/(app)/painel/PanelQuickAdd.test.tsx` falha em 2 de 3 rodadas de `npx vitest run --coverage`. O import dinâmico do `QuickAdd` no primeiro toque passa de 1 s sob carga e cobertura. O mesmo teste passa sozinho (7 de 7) e nos e2e.
- **Root-cause stage:** code-generation (código de teste gerado).
- **Planned fix:** no teste, pré-carregar o módulo `@/ui-kit/QuickAdd/QuickAdd` num `beforeAll`, como o navegador já faz com o chunk, para o primeiro toque não depender do tempo de import. O app não muda. O limite de tempo e os limites de qualidade também não mudam.
- **Estimated impact:** esforço de poucos minutos (1 arquivo de teste); custo financeiro nenhum; risco baixo, porque só o teste muda.
- **Decisão:** você pediu, na mensagem de 2026-12-10 em que disse que ia dormir, para eu seguir a opção recomendada sem perguntar. A opção foi "Retry with fix". Fica registrado aqui para você conferir.
