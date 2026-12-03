# Instruções de Teste — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 5, 7, 9, 11, 13 e 14.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1: Vitest (projetos `unit` e `integration`), Supabase local no Docker e Playwright com axe. Nenhuma dependência nova.

## Framework e configuração

Os mesmos da U1 à U3 (`vitest.config.ts`, `playwright.config.ts`, `supabase/config.jsonc`). A U4 não muda a configuração de testes.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar e `.env.local` gerado: `npm run db:start`.
- O `globalSetup` de integração reaplica as migrações do zero, inclusive as duas da U4.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (SharedKernel, regras, casos de uso, cartões, eventos) | `npx vitest run --project unit src/ledger src/account src/shared-kernel src/platform/events src/platform/log` |
| Servidor e telas | `npx vitest run --project unit src/ui-kit/QuickAdd src/ui-kit/TransactionRow "src/app/(app)/inicio" "src/app/(app)/lancamentos" "src/app/(app)/perfil/cartoes" "src/app/(app)/perfil/recorrentes"` |
| Integração (RLS, funções, garantir o mês, parcelas, restrições, repositórios, cartões, eventos, atomicidade, servidor) | `npx vitest run --project integration tests/integration/u4` |
| Ponta a ponta | `npx playwright test e2e/u4` |

**Antes do primeiro teste:** `npx vitest run --project unit src/ledger src/account src/shared-kernel` prova que o executor está pronto.

As pastas de telas acima são os nomes previstos; se o código usar outros, o comando é corrigido no `code-summary.md` com o caminho real.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado. Os comandos acima, só da U4, não julgam esse piso.
- Volume: cerca de 120 testes (50 de unidade, 18 de componentes e telas, 45 de integração e 7 de ponta a ponta), de 5 a 8 por componente.
- Metas de tempo medidas nos testes de integração: NFR1.13 (garantir o mês), NFR1.14 (lista), NFR1.15 (totais) e NFR1.16 (apagar organizador grande).

## Simulações

- **Casos de uso:** repositórios em memória de `src/testing/in-memory.ts`, ampliados com séries, compras e cartões, e portas de Organizers e Categories falsas.
- **Relógio:** `now` injetado nos casos de uso para o prazo de desfazer, o limite de 12 meses e o mês atual; nos testes de integração, séries paradas são criadas com `start_month` e `last_materialized_month` no passado, pelo dono das migrações.
- **Integração e ponta a ponta:** Supabase local real, com as sessões de cada pessoa aplicadas na transação, como na U1.
- **Rede cortada:** no Playwright, `page.route` derruba o pedido de salvar.

## Dados de teste

- Cada arquivo cria as suas pessoas com emails únicos.
- O segundo organizador do teste de "Hoje · Casa" é criado direto nas tabelas da U1, pelo dono das migrações, sem depender das telas da U3.
- Os testes de volume inserem os lançamentos, séries e compras em lote pelo dono das migrações e rodam `VACUUM ANALYZE` antes de medir.
- Nenhum dado real; nada fala com homologação ou produção.
