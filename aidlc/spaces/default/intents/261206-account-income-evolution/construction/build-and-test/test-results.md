# Resultados de build e testes — Intenção 261206 (U1 a U7)

**Data:** 2026-12-11. **Commit:** `661b94c` (branch `feature/slice-4-benefits`, PR #14), com `develop` e as sete unidades.

## Onde cada coisa rodou

- **Nesta máquina (Windows, Git Bash):** tipos, lint, formatação, unidade e integração, em comandos separados.
  - A suíte completa com cobertura não rodou aqui: a máquina fica com menos de 2 GB livres, e essa execução já tinha parado por falta de memória na U6. Ver `build-instructions.md`.
  - O `next build`, a ponta a ponta e o Lighthouse também não rodaram aqui. Um `next start` antigo, que não foi aberto nesta etapa, ocupa a porta 3000 e usa o `.next/`. Rodar o build trocaria os arquivos desse servidor, e o Playwright o reaproveitaria. Ele não foi encerrado, porque não foi aberto por esta etapa.
- **No CI do PR #14** (Ubuntu, run [48744380672](https://github.com/HumbertoVitalino/money-circle/actions/runs/48744380672), sobre o mesmo commit `661b94c`):
  - o `npm run verify` inteiro, com as 6 etapas;
  - entre elas, o build de produção, a ponta a ponta em Chromium e o Lighthouse.

## Comandos executados

| # | Comando | Onde | Código de saída | Resultado | Tempo |
|---|---|---|---|---|---|
| 1 | `npx tsc --noEmit` | Local | 0 | Sem erros | 8 s |
| 2 | `npx eslint . --max-warnings=0` | Local | 0 | Sem erros nem avisos | 35 s |
| 3 | `npx prettier --check .` | Local | 1 | Só 2 arquivos fora do formato, ambos em `.ux-review/`, uma pasta sua que não está no repositório. Os arquivos do repositório estão todos no formato; o CI, com o checkout limpo, passou nesta etapa. | 16 s |
| 4 | `npx vitest run --project unit` | Local | 0 | 202 arquivos, 2.184 testes, todos passaram | 116 s |
| 5 | `npx vitest run --project integration` | Local (Supabase local, migrações reaplicadas do zero) | 0 | 147 arquivos, 1.392 testes, todos passaram | 1.368 s |
| 6 | `npm run verify` | CI | 0 | 6/6 etapas OK | ~29 min |
| 6.1 | `npx tsc --noEmit` | CI | 0 | OK | 13,2 s |
| 6.2 | `npx eslint . --max-warnings=0` | CI | 0 | OK | 13,2 s |
| 6.3 | `npx prettier --check .` | CI | 0 | OK | 7,5 s |
| 6.4 | `npx vitest run --coverage` | CI | 0 | 349 arquivos, 3.576 testes, todos passaram. Linhas 86,55%. | 1.004,2 s |
| 6.5 | `npx playwright test` (com `npm run build && npm run start`) | CI, Chromium emulando Pixel 7 | 0 | Build de produção sem erro; 112 testes ponta a ponta passaram | 409,3 s |
| 6.6 | `node scripts/lighthouse-dashboard.mjs` | CI, Chromium | 0 | LCP do painel com mediana de 868 ms; da fatura, 803 ms para o dono e 779 ms para a convidada (limite de 3.000 ms) | 247,7 s |
| 7 | Secret scan (gitleaks) | CI | 0 | Sem vazamentos depois de ignorar duas chaves inventadas dos testes de U7, revisadas uma a uma | — |

- **Comandos por unidade:** os `unit-test-instructions.md` das sete unidades apontam pastas dentro dos projetos `unit` e `integration`. Os comandos 4 e 5 rodam essas pastas uma vez só, sem contar nada duas vezes.
- **Ponta a ponta por unidade:** as `e2e/<pasta>` de cada unidade rodaram no comando 6.5.
- **Total:** a unidade e a integração locais somam 349 arquivos e 3.576 testes, os mesmos números do CI (6.4).

## Cobertura do projeto (piso de 80% de linhas)

- **Comando:** `npx vitest run --coverage`, a etapa 4 do `verify` no CI, sobre o projeto montado com as sete unidades.
- **Código de saída:** 0.
- **Resumo** (linha `All files`):

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| 83,93% | 79,57% | 83,38% | **86,55%** |

O piso é de 80% de linhas (`vitest.config.ts` e o Testing Contract de cada unidade): **atendido**. Nenhuma unidade tem piso próprio.

## Falhas

Nenhum teste falhou. Durante a etapa, três correções vieram da revisão do código de U7, antes deste resultado:
1. **A corrida entre marcar uma série e arquivar o benefício:**
   - o gatilho do Pago com agora lê o benefício com `for share`;
   - `ensure_series_month` só copia a marca de um benefício ativo;
   - há dois testes novos de concorrência.
2. **O botão [Lançar gasto] em R14.**
3. **O teste de migração de U6** passou a desconsiderar as linhas das migrações posteriores.

O CI do primeiro envio parou só no detector de segredos, por causa das duas chaves de teste citadas acima.

## Medida feita nesta etapa: espaço das caixinhas (NFR1.63)

O NFR1.63 tinha uma estimativa sem teste. Medi numa cópia temporária de `app.savings_movement`, com os mesmos índices, 20.000 movimentos e `rollback` no fim:

| Medida | Estimativa do NFR1.63 | Medido |
|---|---|---|
| Bytes por movimento, com os índices | menos de 200 | **382** (149 da linha e 233 dos 4 índices) |
| Uma pessoa, 10 movimentos por mês, em 1 ano | menos de 25 KB | cerca de 46 KB |
| Mil pessoas nesse ritmo, em 1 ano | menos de 25 MB | cerca de 46 MB |
| Plano gratuito | 500 MB | 500 MB |

- A meta do NFR1.63 é que o crescimento caiba no plano gratuito. Ela continua **atendida**, com folga de cerca de 10 vezes.
- A estimativa de bytes por movimento estava baixa pela metade. A medida usa UUIDs diferentes em cada linha, o que deixa os índices maiores que no uso real.
- Corrigir a estimativa em `u6-savings/nfr-requirements` e em `docs/operacao/observabilidade.md` fica como pendência para você decidir.

## Target Verification Matrix

A matriz final está em `build-and-test-summary.md`, na seção "Target Verification Matrix". Tem 54 metas: 53 `Met` e 1 `N/A` (TC-CI, que é da etapa CI Pipeline). Nenhuma ficou `Not Met`, `Unverified` ou `Pending`.

## Verificações que dependem da homologação publicada

Estas rodam só depois do merge em `develop`, no `deliver.yml`. São conferências de operação; nenhuma meta desta etapa depende delas.

| Verificação | Onde roda | Etapa do plano |
|---|---|---|
| `e2e/homologacao/entrega.spec.ts` (inclui o VR de referência de U7) e o Lighthouse em homologação | `deliver.yml`, depois do merge | Deployment Execution |
| A semente `scripts/seed-dashboard-reference.mjs` | `deliver.yml`, contra a homologação | Deployment Execution |
