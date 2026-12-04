# Instruções de Teste — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 5, 7, 9, 11, 13 e 14.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1: Vitest (projetos `unit` e `integration`), Supabase local no Docker e Playwright com axe. Nenhuma dependência nova.

## Framework e configuração

Os mesmos da U1 à U5 (`vitest.config.ts`, `playwright.config.ts`, `supabase/config.jsonc`). A U6 não muda a configuração de testes.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar e `.env.local` gerado: `npm run db:start`.
- O `globalSetup` de integração reaplica as migrações do zero, inclusive as duas da U6.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (SharedKernel, domínio e casos de uso da divisão, Ledger, eventos, registrador) | `npx vitest run --project unit src/income-split src/shared-kernel src/ledger src/platform/events src/platform/log` |
| Servidor e telas | `npx vitest run --project unit src/ui-kit/IncomeDialog src/ui-kit/SplitPanel src/ui-kit/QuickAdd src/ui-kit/TransactionRow "src/app/(app)/divisao"` |
| Integração (RLS, funções, congelamento, restrições, repositórios, eventos, servidor) | `npx vitest run --project integration tests/integration/u6` |
| Ponta a ponta | `npx playwright test e2e/u6` |

**Antes do primeiro teste:** `npx vitest run --project unit src/ledger src/shared-kernel src/organizers` prova que o executor está pronto.

As pastas de telas acima são os nomes previstos; se o código usar outros, o comando é corrigido no `code-summary.md` com o caminho real.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado. Os comandos acima, só da U6, não julgam esse piso.
- Volume: cerca de 95 testes (40 de unidade, 12 de componentes e telas, 37 de integração e 6 de ponta a ponta), de 5 a 8 por componente.
- Metas de tempo medidas nos testes de integração: NFR1.21 (Divisão), NFR1.22 (renda) e NFR1.23 (congelamento).

## Simulações

- **Casos de uso:** repositórios em memória de `src/testing/in-memory.ts`, ampliados com rendas, preferências e congelados, e portas falsas de Organizers e Ledger.
- **Cotas:** teste de propriedade com rendas e totais gerados, conferindo que as cotas somam o total e que a sobra segue a regra.
- **Concorrência:** duas conexões do Supabase local, uma gravando a renda e outra encerrando a participação.
- **Integração e ponta a ponta:** Supabase local real, com as sessões de cada pessoa aplicadas na transação; os membros entram pelos mecanismos da U3.

## Dados de teste

- Cada arquivo cria as suas pessoas com emails únicos.
- Os testes de volume inserem rendas e lançamentos em lote pelo dono das migrações e rodam `VACUUM ANALYZE` antes de medir.
- Nenhum dado real; nada fala com homologação ou produção.
