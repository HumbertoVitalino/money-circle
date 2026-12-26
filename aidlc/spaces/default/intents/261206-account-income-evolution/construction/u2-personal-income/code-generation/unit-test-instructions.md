# Instruções de teste — U2 (ajuste do mês e entrada avulsa)

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com dois projetos:
  - `unit`: unidade e componentes, com jsdom e Testing Library;
  - `integration`: contra o Supabase local, com todas as migrações reaplicadas do zero.
- **Playwright**, já configurado em `playwright.config.ts` (Chromium emulando Pixel 7, `pt-BR`, com o axe), contra `next build` e `next start`.
- Nenhuma ferramenta nova. Os cenários aleatórios usam um gerador com semente fixa escrito no próprio teste, como em U1.

## Antes de rodar

O Supabase local precisa estar no ar, com Docker:

```bash
npm run db:start
```

## Comandos desta unidade

Cada comando roda a partir da raiz do projeto e só os testes de U2.

Unidade e componentes:

```bash
npx vitest run --project unit src/personal-income src/income-split src/shared-kernel/split-proportionally.test.ts src/platform/log/logger.test.ts src/ui-kit/MonthIncomeDialog src/ui-kit/OneOffIncomeForm "src/app/(app)/perfil/rendimentos"
```

Integração contra o Supabase local:

```bash
npx vitest run --project integration tests/integration/u2-income
```

Ponta a ponta:

```bash
npx playwright test e2e/u2-income
```

O comando do primeiro passo de teste (Step 2 do plano) é o de integração acima. Ele roda antes de existir qualquer teste de U2, sai sem testes encontrados e confirma que o executor está pronto.

## Cobertura

- O piso do projeto é 80% de linhas, configurado em `vitest.config.ts`. Ele vale para o projeto inteiro e é medido pelo Build and Test sobre a suíte completa (`npm run verify`), não por estes comandos.
- Nenhum comando acima liga a cobertura, então nenhum deles falha pelo piso.
- Não há meta de cobertura própria de U2.

## Volume (estratégia Standard)

De 5 a 8 testes por componente, mais integração nas fronteiras:

| Componente | Unidade e componentes | Integração | Ponta a ponta |
|---|---|---|---|
| PersonalIncome: ajuste (domínio e casos de uso) | cerca de 12 | repositório, RLS, concorrência | `adjust.spec.ts` |
| PersonalIncome: avulsa (domínio e casos de uso) | cerca de 8 | repositório, RLS, repetição em paralelo | `one-off.spec.ts` |
| IncomeSplit: prontidão e Divisões afetadas | cerca de 8 | `month-split`, `freeze`, `targets`, equivalência | `split.spec.ts` |
| Plataforma (registrador) | cerca de 4 | `logs` | — |
| Ações do servidor | cerca de 8 | `server` (outra origem) | — |
| Telas (seção, R4, R5) | cerca de 12 | — | `keyboard.spec.ts` com o axe |
| Banco e operação | — | `privileges`, `migration`, `events`, `plans`, `performance` | — |

## Dublês e dados de teste

- **Unidade e casos de uso:** os dublês em memória de `src/testing/in-memory.ts`, atualizados no Step 15: ajustes, avulsas, a soma do mês, a prontidão e as Divisões afetadas. Nada de mock de banco escrito à mão em cada teste.
- **Integração:** cada arquivo cria as próprias pessoas, organizadores, vínculos e fontes pelos ajudantes de `tests/integration/support/`, e o Supabase local é recriado do zero pelas migrações.
  - O teste da migração aplica as migrações até a de U1, grava fontes, valores, consentimentos, gastos e meses congelados, e só então aplica a de U2.
  - `tests/integration/support/explain.ts`, de U1, serve para os testes de plano.
- **Desempenho e plano:** um gerador no próprio teste cria o volume de referência (20 fontes abertas e 20 encerradas com 24 mudanças, ajustes em 120 meses, 6.000 avulsas e 10 organizadores) e o volume de fundo de 1.000 outras pessoas. No fim, apaga tudo no `afterAll`, como em U1.
- **Ponta a ponta:** as contas e os organizadores são criados pelos ajudantes de `e2e/support/`. A Divisão usa duas contas num organizador compartilhado.
