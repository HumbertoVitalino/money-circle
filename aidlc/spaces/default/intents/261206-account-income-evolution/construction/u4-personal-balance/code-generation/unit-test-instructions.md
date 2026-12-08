# Instruções de teste — U4 (patrimônio, saldo, painel e Pendências)

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com dois projetos:
  - `unit`: unidade e componentes, com jsdom e Testing Library;
  - `integration`: contra o Supabase local, com todas as migrações reaplicadas do zero.
- **Playwright**, já configurado em `playwright.config.ts`: Chromium emulando Pixel 7, `pt-BR` e o axe, contra `next build` e `next start`.
- **Lighthouse** (`@lhci/cli@0.16.1`, a mesma versão fixa do `deliver.yml`), só na etapa nova do `verify` (`scripts/lighthouse-dashboard.mjs`).
- Nenhuma biblioteca nova. O teste de propriedade usa um gerador próprio com semente fixa. Os testes de concorrência usam duas conexões, pelos ajudantes de `tests/integration/support/`, como os de U1 a U3.

## Antes de rodar

O Supabase local precisa estar no ar, com Docker:

```bash
npm run db:start
```

## Comandos desta unidade

Cada comando roda a partir da raiz do projeto e só os testes de U4.

Unidade e componentes:

```bash
npx vitest run --project unit src/personal-balance src/shared-kernel/money.test.ts src/income-split src/monthly-overview src/account/application src/platform/log/logger.test.ts src/platform/events src/ui-kit/PersonBalanceCard src/ui-kit/PendingList src/ui-kit/BlockErrorBoundary src/ui-kit/StartingWealthForm src/ui-kit/MyShareList src/ui-kit/TransactionRow src/ui-kit/BalanceCard src/ui-kit/OrganizerSwitcher "src/app/(app)/painel" "src/app/(app)/pendencias" "src/app/(app)/perfil/rendimentos" "src/app/(app)/balance-handlers.test.ts" src/app/boas-vindas "src/app/(auth)/auth-handlers.test.ts"
```

Integração contra o Supabase local:

```bash
npx vitest run --project integration tests/integration/u4-balance
```

Ponta a ponta:

```bash
npx playwright test e2e/u4-balance
```

Lighthouse do painel, com o volume de referência (precisa do build feito pelo ponta a ponta):

```bash
node scripts/lighthouse-dashboard.mjs
```

O comando do primeiro passo de teste (Step 2 do plano) é o de integração acima. Ele roda antes de existir qualquer teste de U4, sai sem testes encontrados e confirma que o executor está pronto.

Os testes antigos que o Step 19 ajusta (os que dependem do destino `/inicio` depois de entrar ou do saldo "entradas menos gastos" do `BalanceCard`, e `e2e/homologacao/entrega.spec.ts`) não fazem parte destes comandos. Eles rodam no `npm run verify` do Step 22 e no Build and Test; o de homologação roda na entrega.

## Cobertura

- O piso do projeto é 80% de linhas, configurado em `vitest.config.ts`. Ele vale para o projeto inteiro e é medido pelo Build and Test sobre a suíte completa (`npm run verify`), não por estes comandos.
- Nenhum comando acima liga a cobertura, então nenhum deles falha pelo piso.
- U4 não tem meta de cobertura própria. As metas de U4 são as de tempo e de LCP dos testes de desempenho e do Lighthouse, que não podem ser afrouxadas.

## Volume (estratégia Standard)

De 5 a 8 testes por componente, mais integração nas fronteiras e os testes que os requisitos pedem:

| Componente | Unidade e componentes | Integração | Ponta a ponta |
|---|---|---|---|
| Domínio do PersonalBalance (saldo, minha parte, distribuição, chave, linhas, conferência, boas-vindas) | cerca de 30, com 1 de propriedade | `balance`, `equivalence` | — |
| Dinheiro (`addCents`, `subCents`, `centsFromDb`, `distribute`) | cerca de 6 | — | — |
| Banco (patrimônio, marca, saídas, janelas, funções restritas, privilégios, exclusão, migração) | — | `wealth`, `welcome`, `exits`, `windows`, `share-inputs`, `month-splits`, `left-splits`, `privileges`, `deletion`, `migration` | — |
| Repositórios | — | `repositories` | — |
| Portas e casos de uso (PersonalBalance, IncomeSplit, MonthlyOverview, Ledger, Account, exclusão) | cerca de 16 | — | — |
| Plataforma (registrador e ordem dos assinantes) | cerca de 5 | — | — |
| Ações e destino depois de entrar | cerca de 8 | `server` | `welcome` |
| Telas e componentes | cerca de 12 | — | `wealth`, `dashboard`, `month-list`, `pending`, `organizer-top`, `recalc`, `left-organizer` |
| Resumo guardado por mês (tabelas, invalidação, leitura e gravação) | cerca de 5, nos dublês | `summary`, com 1 de propriedade (o saldo com resumo é igual ao calculado desde o início) | — |
| Desempenho | — | `performance`, `plans` (com o resumo em dia, depois de uma mudança no mês atual e depois de uma no mês mais antigo) | Lighthouse do painel |

## Dublês e dados de teste

- **Unidade e casos de uso:** os dublês em memória de `src/testing/in-memory.ts`, atualizados no Step 12. Nada de mock de banco escrito à mão em cada teste.
- **Integração:** cada arquivo cria as próprias pessoas, organizadores, vínculos, fontes de renda e gastos pelos ajudantes de `tests/integration/support/`, e o Supabase local é recriado do zero pelas migrações.
  - O teste da migração aplica as migrações até a de U3, grava saídas e perfis, e só então aplica a de U4.
  - Os testes que agem como `authenticated` usam o cliente da sessão de cada pessoa, nunca o papel de serviço.
  - As datas dos meses são fixas nos testes (o relógio é injetado), para que "36 meses atrás" não mude com o calendário.
- **Desempenho, plano e Lighthouse:** `tests/integration/u4-balance/reference-volume.sql` monta o volume de Q1: 3 organizadores compartilhados com 10 membros, 36 meses e 10.000 gastos cada (20% Só de, 20 séries e 50 compras); o Pessoal com 1.000 gastos; 3 fontes, 1 ajuste e 1 entrada avulsa por mês; o patrimônio há 36 meses; e 1.000 organizadores de fundo. O teste de desempenho apaga tudo no `afterAll`; o Lighthouse roda sobre um banco que a integração recria do zero na próxima vez.
- **Ponta a ponta:** as contas e o organizador compartilhado são criados pelos ajudantes de `e2e/support/`, com duas contas (Rafa e Ana).
