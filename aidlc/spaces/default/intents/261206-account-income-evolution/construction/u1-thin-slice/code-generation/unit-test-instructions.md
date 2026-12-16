# Instruções de teste — U1 (fatia fina: renda do perfil na Divisão)

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com dois projetos: `unit` (unidade e componentes, jsdom e Testing Library) e `integration` (contra o Supabase local, com todas as migrações reaplicadas do zero).
- **Playwright**, já configurado em `playwright.config.ts` (Chromium emulando Pixel 7, `pt-BR`, com o axe), contra `next build` e `next start`.
- Nenhuma ferramenta nova. Os testes de cenários aleatórios usam um gerador com semente fixa escrito no próprio teste.

## Antes de rodar

O Supabase local precisa estar no ar, com Docker:

```bash
npm run db:start
```

## Comandos desta unidade

Cada comando roda a partir da raiz do projeto e só os testes de U1.

Unidade e componentes:

```bash
npx vitest run --project unit src/personal-income src/income-split src/shared-kernel/split-proportionally.test.ts src/ledger/domain src/platform/log/logger.test.ts src/platform/events src/ui-kit/IncomeSourceList src/ui-kit/IncomeSourceForm src/ui-kit/SplitPanel src/ui-kit/QuickAdd "src/app/(app)/perfil/rendimentos" "src/app/(app)/divisao" "src/app/(app)/split-handlers.test.ts" "src/app/(app)/ledger-handlers.test.ts"
```

Integração contra o Supabase local:

```bash
npx vitest run --project integration tests/integration/u1-income
```

Ponta a ponta:

```bash
npx playwright test e2e/u1-income
```

O comando do primeiro passo de teste (Step 5 do plano) é o de integração acima; ele já roda antes de existir qualquer teste de U1 (sai sem testes encontrados) e confirma que o executor está pronto.

## Cobertura

- O piso do projeto é 80% de linhas, configurado em `vitest.config.ts`. Ele vale para o projeto inteiro e é medido pelo Build and Test sobre a suíte completa (`npm run verify`), não por estes comandos. Nenhum comando acima liga a cobertura, então nenhum deles falha pelo piso.
- Não há meta de cobertura própria de U1.

## Volume (estratégia Standard)

De 5 a 8 testes por componente, mais integração nas fronteiras:

| Componente | Unidade e componentes | Integração | Ponta a ponta |
|---|---|---|---|
| PersonalIncome (domínio e casos de uso) | cerca de 16 | repositório, RLS, privilégios, concorrência | `sources.spec.ts` |
| IncomeSplit (domínio, casos de uso, funções do banco) | cerca de 14 | `month-split`, `freeze`, `events`, equivalência | `split.spec.ts` |
| Ledger e Categories (só gastos) | cerca de 8 | migração e recusa de entrada | `quick-add.spec.ts` |
| Plataforma (registrador, ordem de eventos) | cerca de 6 | `logs` | — |
| Telas (fontes, Divisão, registro rápido) | cerca de 16 | `server` (outra origem) | os três acima com o axe |
| Desempenho | — | `performance` (100 medidas, contagem de instruções) | — |

## Dublês e dados de teste

- **Unidade e casos de uso:** os dublês em memória de `src/testing/in-memory.ts`, atualizados no Step 19 (fontes, valores, soma do mês, trava, marca e congelamento). Nada de mock de banco escrito à mão em cada teste.
- **Integração:** cada arquivo cria as próprias pessoas, organizadores e vínculos pelos ajudantes de `tests/integration/support/`, e o Supabase local é recriado do zero pelas migrações. O teste da migração gera os dados de demonstração aplicando as migrações até a anterior a U1, grava rendas, entradas, séries, consentimentos, gastos e meses congelados, e só então aplica a de U1.
- **Desempenho:** um gerador no próprio teste cria 10 membros, 20 fontes por membro, 24 mudanças por fonte, 10.000 lançamentos e um organizador criado há 36 meses.
- **Ponta a ponta:** as contas e os organizadores são criados pelos ajudantes de `e2e/support/`; a Divisão usa duas contas num organizador compartilhado.
