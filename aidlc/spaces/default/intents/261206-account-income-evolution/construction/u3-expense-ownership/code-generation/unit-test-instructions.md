# Instruções de teste — U3 ("de quem é" e confirmação)

## Ferramentas

- **Vitest**, já configurado em `vitest.config.ts`, com dois projetos:
  - `unit`: unidade e componentes, com jsdom e Testing Library;
  - `integration`: contra o Supabase local, com todas as migrações reaplicadas do zero.
- **Playwright**, já configurado em `playwright.config.ts`: Chromium emulando Pixel 7, `pt-BR` e o axe, contra `next build` e `next start`.
- Nenhuma ferramenta nova. Os testes de concorrência usam duas conexões, pelos ajudantes de `tests/integration/support/`, como os de U1 e U2.

## Antes de rodar

O Supabase local precisa estar no ar, com Docker:

```bash
npm run db:start
```

## Comandos desta unidade

Cada comando roda a partir da raiz do projeto e só os testes de U3.

Unidade e componentes:

```bash
npx vitest run --project unit src/ledger src/platform/log/logger.test.ts src/platform/events src/ui-kit/OwnershipChoice src/ui-kit/QuickAdd src/ui-kit/TransactionRow src/ui-kit/States "src/app/(app)/lancamentos" "src/app/(app)/inicio" "src/app/(app)/ledger-handlers.test.ts"
```

Integração contra o Supabase local:

```bash
npx vitest run --project integration tests/integration/u3-ownership
```

Ponta a ponta:

```bash
npx playwright test e2e/u3-ownership
```

O comando do primeiro passo de teste (Step 2 do plano) é o de integração acima. Ele roda antes de existir qualquer teste de U3, sai sem testes encontrados e confirma que o executor está pronto.

Os testes antigos que o Step 17 ajusta, como os ponta a ponta de `e2e/u6`, `e2e/u7`, `e2e/u1-income` e `e2e/u2-income` e os de integração de `u6`, `u1-income`, `u2-income` e `u7`, não fazem parte destes comandos. Eles rodam no `npm run verify` do Step 19 e no Build and Test.

## Cobertura

- O piso do projeto é 80% de linhas, configurado em `vitest.config.ts`. Ele vale para o projeto inteiro e é medido pelo Build and Test sobre a suíte completa (`npm run verify`), não por estes comandos.
- Nenhum comando acima liga a cobertura, então nenhum deles falha pelo piso.
- U3 não tem meta de cobertura própria.

## Volume (estratégia Standard)

De 5 a 8 testes por componente, mais integração nas fronteiras:

| Componente | Unidade e componentes | Integração | Ponta a ponta |
|---|---|---|---|
| Domínio do "de quem é" (`ownership.ts`) | cerca de 20, com a tabela de casos | `equivalence` | — |
| Casos de uso do Ledger (registrar, editar, trocar, responder, decidir, saída) | cerca de 16 | `repositories`, `answer`, `exit`, `concurrency` | `record-member`, `confirm`, `refused`, `reconfirm`, `exit` |
| Banco (gatilho, ponte, privilégios, migração, Divisão) | — | `trigger`, `bridge`, `privileges`, `migration`, `split` | — |
| Plataforma (registrador e ordem dos assinantes) | cerca de 5 | `logs` | — |
| Ações do servidor | cerca de 8 | `server` (outra origem) | — |
| Telas (`OwnershipChoice`, edição, lista, registro rápido) | cerca de 12 | — | `keyboard` com o axe |
| Desempenho | — | `plans`, `performance` | — |

## Dublês e dados de teste

- **Unidade e casos de uso:** os dublês em memória de `src/testing/in-memory.ts`, atualizados no Step 12. Nada de mock de banco escrito à mão em cada teste.
- **Integração:** cada arquivo cria as próprias pessoas, organizadores e vínculos pelos ajudantes de `tests/integration/support/`, e o Supabase local é recriado do zero pelas migrações.
  - O teste da migração aplica as migrações até a de U2 e grava gastos `split`, `individual` e do Pessoal, séries e compras. Só então aplica a de U3.
  - Os testes que agem como `authenticated` usam o cliente da sessão de cada pessoa, nunca o papel de serviço.
- **Desempenho e plano:** um gerador no próprio teste cria o volume de Q1 e o de fundo. O volume de Q1 é: 10 membros, 36 meses, 10.000 gastos, 20% Só de, 50 pendentes, 50 recusados, 20 séries e 50 compras, em 10 organizadores. O de fundo é de 1.000 organizadores. O gerador apaga tudo no `afterAll`.
- **Ponta a ponta:** as contas e o organizador compartilhado são criados pelos ajudantes de `e2e/support/`, com duas contas.
