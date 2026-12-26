# Instruções de Teste — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 6, 8, 10, 12, 14 e 15.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1: Vitest (projetos `unit` e `integration`), Supabase local no Docker e Playwright com axe. Nenhuma dependência nova.

## Framework e configuração

Os mesmos da U1 à U4 (`vitest.config.ts`, `playwright.config.ts`, `supabase/config.jsonc`). A U5 não muda a configuração de testes.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar e `.env.local` gerado: `npm run db:start`.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (domínio, casos de uso, porta do Ledger, registrador) | `npx vitest run --project unit src/monthly-overview src/ledger/application/ledger-port.test.ts src/platform/log` |
| Servidor e telas | `npx vitest run --project unit src/ui-kit/BalanceCard src/ui-kit/CategoryBars src/ui-kit/MonthlyBars src/ui-kit/MonthNav src/ui-kit/OrganizerSwitcher "src/app/(app)/resumo" "src/app/(app)/inicio"` |
| Integração (leituras do Ledger, Resumo, saldos, exportação, servidor) | `npx vitest run --project integration tests/integration/u5` |
| Ponta a ponta | `npx playwright test e2e/u5` |

**Antes do primeiro teste:** `npx vitest run --project unit src/ledger src/shared-kernel` prova que o executor está pronto.

As pastas de telas acima são os nomes previstos; se o código usar outros, o comando é corrigido no `code-summary.md` com o caminho real.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado. Os comandos acima, só da U5, não julgam esse piso.
- Volume: cerca de 75 testes (35 de unidade, 12 de componentes e telas, 22 de integração e 6 de ponta a ponta), de 5 a 8 por componente.
- Metas de tempo medidas nos testes de integração: NFR1.18 (Resumo), NFR1.19 (saldos) e NFR1.20 (exportação).

## Simulações

- **Casos de uso:** portas falsas de Ledger, Organizers e Categories de `src/testing/in-memory.ts`, com falhas injetadas numa janela da exportação e nos saldos.
- **Relógio:** `now` injetado para o mês atual e a janela de 6 meses; o gasto às 23h30 de 30/11 é gravado com a data civil de São Paulo.
- **Integração e ponta a ponta:** Supabase local real, com as sessões de cada pessoa aplicadas na transação.
- **Download:** o Playwright captura o evento de download e lê o arquivo.

## Dados de teste

- Cada arquivo cria as suas pessoas com emails únicos.
- O segundo organizador é criado direto nas tabelas, pelo dono das migrações, como na U4.
- Os testes de volume inserem 10.000 lançamentos em lote em 10 anos e rodam `VACUUM ANALYZE` antes de medir.
- Nenhum dado real; nada fala com homologação ou produção.
