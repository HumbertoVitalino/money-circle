# Conferência de Fronteira — Construção → Operação (intenção 261206)

**Resultado: PASS.**
- As sete unidades estão construídas e testadas, e a revisão do código de cada uma terminou em READY.
- A rastreabilidade entre unidades passou.
- O CI cobra no GitHub os mesmos comandos da Build and Test e ficou verde no PR #14 (run 48744380672, commit `661b94c`).

**Arquivos lidos:**
- `construction/build-and-test/cross-unit-traceability.md`, `build-and-test-summary.md` e `test-results.md`.
- De cada uma das sete unidades: `construction/<unidade>/code-generation/traceability.json` e a última revisão em `reviews/`.
- `construction/ci-pipeline/quality-gates.md` e `ci-config.md`.
- `.github/workflows/ci.yml` e `scripts/verify.mjs`.

## 1. Todas as unidades construídas e testadas

| Unidade | IDs de origem | OK | N/A | GAP | Revisão do código |
|---|---|---|---|---|---|
| U1 Fatia fina (renda no perfil) | 83 | 81 | 2 | 0 | READY (`review-02.md`) |
| U2 Renda pessoal | 85 | 83 | 2 | 0 | READY |
| U3 De quem é o gasto | 105 | 99 | 6 | 0 | READY |
| U4 Saldo pessoal | 133 | 132 | 1 | 0 | READY |
| U5 Cartões compartilhados | 128 | 113 | 15 | 0 | READY |
| U6 Caixinhas | 73 | 66 | 7 | 0 | READY |
| U7 VR/VA e textos legais | 84 | 77 | 7 | 0 | READY |

**Testes do commit `661b94c`:**
- unidade e integração: 349 arquivos, 3.576 testes;
- ponta a ponta: 112 testes, no Chromium;
- cobertura de linhas: 86,55%;
- Lighthouse do painel: 868 ms.

Todos passaram. A Target Verification Matrix tem 53 metas `Met` e 1 `N/A`: TC-CI, que é desta etapa e está atendida pelo portão 6 de `quality-gates.md`.

## 2. Achados sem resolução

**Nenhum achado bloqueante.** Os dois Major da revisão de U7 foram corrigidos antes da Build and Test, nos commits `0356bd6` e anteriores.

**Pendências registradas, todas com dono:**
- **Política 2026-12-v2:** é um rascunho e precisa da sua revisão antes da produção. Está na lista de `docs/operacao/liberacao.md`.
- **Voltar o código para antes de U7:** prende em "Antes de começar" quem aceitou a v2. O contorno está em `docs/operacao/volta-atras.md`.
- **NFR1.63:** a estimativa de bytes por movimento das caixinhas precisa de correção no texto. A meta foi atendida.

## 3. Rastreabilidade entre unidades

`cross-unit-traceability.md`: **PASSOU**. São 202 requisitos e critérios, 202 cobertos e nenhum passado de uma unidade para outra sem ser construído.

## 4. O CI cobra os comandos da Build and Test

| Comando da Build and Test | Portão no CI (`quality-gates.md`) |
|---|---|
| `npx tsc --noEmit` | 3 |
| `npx eslint . --max-warnings=0` | 4 |
| `npx prettier --check .` | 5 |
| `npx vitest run --project unit` e `--project integration` | 6 (as duas partes numa execução só, `npx vitest run --coverage`) |
| Cobertura ≥ 80% de linhas | 7 |
| `npx playwright test` | 8 |
| `node scripts/lighthouse-dashboard.mjs` | 9 |

As verificações que dependem da homologação publicada (`e2e/homologacao/entrega.spec.ts`, a semente e o Lighthouse de lá) rodam no `deliver.yml`, depois do merge em `develop`, e são cobradas pelo `entrega-homologacao` antes da promoção para `main`.
