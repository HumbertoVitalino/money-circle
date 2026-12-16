# Resultados dos Testes — Orçabeto (U1 a U7)

**Ambiente:**
- Data: 2026-12-04.
- Windows 11, Git Bash, Node 24.16.0, npm 11.13.0.
- Docker 29.5.3 e Supabase CLI 3.4.0, com o Supabase local no ar (`127.0.0.1:54322`).
- Navegador dos testes de ponta a ponta: Chromium do Playwright, um navegador real, contra `next build` + `next start`.

## Execução final: `npm run verify`

Comando: `npm run verify` (`node scripts/verify.mjs`). Código de saída: **0**. Saída: "verify: todas as etapas passaram."

| # | Etapa | Comando | Resultado | Tempo |
|---|---|---|---|---|
| 1 | Tipos | `npx tsc --noEmit` | OK | 5,5 s |
| 2 | Lint | `npx eslint . --max-warnings=0` | OK | 12,9 s |
| 3 | Formatação | `npx prettier --check .` | OK | 5,7 s |
| 4 | Unidade e componentes | `npx vitest run --project unit` | 125 arquivos, **1.024/1.024** | 40,1 s |
| 5 | Integração (Supabase local) | `npx vitest run --project integration` | 48 arquivos, **457/457** | 115,9 s |
| 6 | Ponta a ponta (Chromium) | `npx playwright test` | **56/56** | 200,8 s |
| 7 | Cobertura (suíte completa) | `npx vitest run --coverage` | 173 arquivos, 1.481/1.481; **88,18% de linhas** | 201,9 s |

- **Build de produção:** `npm run build` (`next build`) rodou sem erro dentro da etapa 6, que sobe o servidor do Playwright com `npm run build && npm run start`.
- **Comandos de unidade por unidade:** os comandos de `unit-test-instructions.md` de cada unidade são subconjuntos da etapa 4. Ela roda todos de uma vez, uma única vez.

## Cobertura do projeto (piso de 80% de linhas)

Comando: `npx vitest run --coverage`, a etapa 7 acima, num comando próprio. Código de saída: **0**. Relatório: `coverage/coverage-summary.json`.

| Métrica | Coberto | Total | % |
|---|---|---|---|
| **Linhas** | 4.283 | 4.857 | **88,18%** |
| Instruções | 4.822 | 5.606 | 86,01% |
| Ramos | 3.133 | 3.831 | 81,78% |
| Funções | 1.422 | 1.644 | 86,49% |

O limite de 80% de linhas em `vitest.config.ts` não foi alterado.

## Outros comandos

| Comando | Resultado |
|---|---|
| `node --test scripts/check-auth-config.test.mjs` | 10/10 |
| `npx vitest run --project integration tests/integration/u7/server.test.ts tests/integration/u7/deletion.test.ts -t "NFR1.2"`, 3 rodadas | 2/2 nas 3 rodadas: NFR1.25 com o teste inteiro em 452, 412 e 383 ms; NFR1.26 com o teste inteiro, incluindo a montagem dos dados, em 1.715, 1.479 e 1.472 ms |
| `aidlc engine sensor-traceability --stage build-and-test` | 1ª execução FAIL (NFR1, NFR11); 2ª PASS (ver `cross-unit-traceability.md`) |

## Falhas encontradas e correções nesta etapa

| # | Falha | Causa | Correção | Tentativa |
|---|---|---|---|---|
| 1 | `eslint . --max-warnings=0`: 1 erro, `react-hooks/set-state-in-effect`, em `src/app/(auth)/recuperar-senha/RecoveryForm.tsx:29` | O efeito chamava `setEmail` para preencher o email lembrado | O campo de email ficou não controlado, e o efeito escreve o valor direto no elemento. A regra continua ligada. Os 26 testes de `src/app/(auth)` passaram. | 1 de 2 |
| 2 | `prettier --check .`: 39 arquivos fora do formato (U7) | Os arquivos tinham LF; só o formato estava errado, porque parte dos arquivos tocados pela U7 não passou pelo Prettier | `prettier --write` nos 39 arquivos, sem mudança de lógica | 1 de 2 |
| 3 | NFR1.25 (integração) e NFR1.26 sem teste (GAP na U7) | As medições de tempo não tinham sido escritas | Escritos dois testes de integração novos, verdes em 3 rodadas | 1 de 2 |
| 4 | 1ª execução do `verify`: falhou na etapa 5, integração (1 teste) | O `verify` rodou enquanto eu ainda editava `tests/integration/u7/server.test.ts` | Nenhuma no produto: a 2ª execução, com os arquivos prontos, passou nas 7 etapas | — |

A falha 4 também prova NFR11.3: o `verify` parou na etapa que falhou, imprimiu o resumo OK/FALHOU e não rodou as etapas seguintes.

A primeira execução da ponta a ponta, feita antes das correções 1 e 2, também passou 56/56. A da execução final é a que vale.

## Loop-Back Log

Nenhum. Todas as falhas foram corrigidas na própria etapa, na primeira tentativa, e nenhuma meta foi enfraquecida.

## Testes não executados

| Teste | Por quê | Quem executa |
|---|---|---|
| `e2e/homologacao/entrega.spec.ts` e o Lighthouse (NFR1.1) | Precisam da homologação publicada | Etapa 7 do `deliver.yml` (CI Pipeline) |
| Fluxos `ci.yml`, `deliver.yml` e `auth-config.yml` | Nada foi enviado ao GitHub | CI Pipeline |
| `scripts/backup.sh` contra um banco real | É o roteiro do operador contra a produção | Você, antes da abertura (B7) |
