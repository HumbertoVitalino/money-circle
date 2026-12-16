# Instruções de teste — U5 (cartões compartilhados, fatura, pagamento e repasse)

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com dois projetos:
  - `unit`: unidade e componentes, com jsdom e Testing Library;
  - `integration`: contra o Supabase local, com todas as migrações reaplicadas do zero.
- **Playwright**, já configurado em `playwright.config.ts`: Chromium emulando Pixel 7, `pt-BR` e o axe, contra `next build` e `next start`.
- **Lighthouse** (`@lhci/cli@0.16.1`, a mesma versão fixa do `deliver.yml`), na etapa "painel e fatura (Lighthouse)" do `verify` (`scripts/lighthouse-dashboard.mjs`).
- **Node test runner** (`node --test`) para os scripts `.mjs`, como já é feito com `scripts/*.test.mjs`.
- Nenhuma biblioteca nova. Os casos gerados usam um gerador próprio com semente fixa. Os testes de concorrência usam duas conexões, pelos ajudantes de `tests/integration/support/`.

## Antes de rodar

O Supabase local precisa estar no ar, com Docker:

```bash
npm run db:start
```

## Comandos desta unidade

Cada comando roda a partir da raiz do projeto e só os testes de U5.

Prontidão do executor (Step 2 do plano): roda antes de existir qualquer teste de U5 e termina sem testes encontrados:

```bash
npx vitest run --project integration tests/integration/u5-cards --passWithNoTests
```

Unidade e componentes:

```bash
npx vitest run --project unit src/cards src/ledger src/account src/personal-balance src/income-split src/platform/log/logger.test.ts src/platform/events src/ui-kit/QuickAdd src/ui-kit/CardDialog src/ui-kit/CardShareDialog src/ui-kit/CardList src/ui-kit/InvoiceSummary src/ui-kit/InvoiceItems src/ui-kit/InvoiceRecordForm src/ui-kit/PendingList "src/app/(app)/cartoes" "src/app/(app)/pendencias" "src/app/(app)/painel" "src/app/(app)/perfil/cartoes" src/app/_server
```

Integração contra o Supabase local:

```bash
npx vitest run --project integration tests/integration/u5-cards
```

Scripts de entrega:

```bash
node --test scripts/lighthouse-landed.test.mjs
```

Ponta a ponta:

```bash
npx playwright test e2e/u5-cards
```

Lighthouse do painel e das duas faturas, com o volume de referência (precisa do build feito pelo ponta a ponta):

```bash
node scripts/lighthouse-dashboard.mjs
```

Os testes antigos que o Step 18 ajusta (os que abrem Perfil > Cartões e `e2e/homologacao/entrega.spec.ts`) não fazem parte destes comandos. Eles rodam no `npm run verify` do Step 21 e no Build and Test; o de homologação roda na entrega.

## Cobertura

- O piso do projeto é 80% de linhas, configurado em `vitest.config.ts`. Ele vale para o projeto inteiro e é medido pelo Build and Test sobre a suíte completa, num comando próprio (`npm run verify`), não por estes comandos.
- Nenhum comando acima liga a cobertura, então nenhum deles falha pelo piso.
- U5 não tem meta de cobertura própria. As metas de U5 são as de tempo, de plano, de LCP e o teto de 30 s da migração, que não podem ser afrouxadas.

## Volume (estratégia Standard)

De 5 a 8 testes por componente, mais integração nas fronteiras e os testes que os requisitos pedem:

| Componente | Unidade e componentes | Integração | Ponta a ponta |
|---|---|---|---|
| Domínio do Cards (mês da fatura, fatura, parte da convidada, `splitByShares`, compartilhamento, cartão) | cerca de 35, com 200 casos gerados | `guest-share`, `equivalence`, `invoice-month` | — |
| Banco (tabelas, RLS, funções, gatilhos, exclusão, fim automático, leitores de mês, migração) | — | `shares`, `invites`, `rls`, `card-guard`, `invoice`, `payments`, `transfers`, `auto-end`, `deletion`, `month-readers`, `privileges`, `migration` | — |
| Repositórios | — | `repositories` | — |
| Portas e casos de uso (Cards, Ledger, Account, Pendências, eventos) | cerca de 20 | — | — |
| Plataforma (registrador e ordem dos assinantes) | cerca de 6 | — | — |
| Ações do servidor | cerca de 12 | `server` | — |
| Telas e componentes | cerca de 15 | — | `cards`, `share`, `purchase`, `invoice`, `records`, `auto-end` |
| Scripts de entrega | cerca de 5 (`lighthouse-landed`) | — | — |
| Desempenho | — | `performance`, `plans` (fatura com 300 e 600 compras, 12 e 36 meses, `my_cards` com 5 cartões, convites, Pendências com convites, ações) | Lighthouse do painel e das duas faturas |

## Dublês e dados de teste

- **Unidade e casos de uso:** os dublês em memória de `src/testing/in-memory.ts`, atualizados no Step 12. Nada de mock de banco escrito à mão em cada teste.
- **Integração:** cada arquivo cria as próprias pessoas (Rafa, dono; Ana, convidada; Caio, outro membro), organizadores, vínculos, rendas, cartões e compras pelos ajudantes de `tests/integration/support/`, e o Supabase local é recriado do zero pelas migrações.
  - O teste da migração aplica as migrações até a de U4, grava compras parceladas no cartão e dados de U4, e só então aplica a de U5.
  - Os testes que agem como `authenticated` usam o cliente da sessão de cada pessoa, nunca o papel de serviço.
  - As datas são fixas nos testes, para que o mês da fatura não mude com o calendário.
- **Desempenho, plano e Lighthouse:** `tests/integration/u5-cards/reference-volume.sql` monta, por cima do volume de U4, um cartão da pessoa de referência com fechamento 25 e até 300 compras no mês medido nos organizadores compartilhados e no Pessoal (600 no teste de NFR1.56), uma segunda conta convidada ativa e 1.000 cartões de fundo. O teste de desempenho apaga tudo no `afterAll`.
- **Ponta a ponta:** as contas e o organizador compartilhado são criados pelos ajudantes de `e2e/support/`, com duas contas (Rafa e Ana).
