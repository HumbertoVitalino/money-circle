# Instruções de Teste — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 6, 8, 10, 12 e 14.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas: `construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md` (Vitest, Supabase local no Docker, Playwright).

## Framework e configuração

| Peça | Arquivo | Papel |
|---|---|---|
| Vitest, projeto `unit` | `vitest.config.ts` | Testes de unidade em `src/**/*.test.ts` (Node) e de componente em `src/**/*.test.tsx` (jsdom com Testing Library) |
| Vitest, projeto `integration` | `vitest.config.ts` | Testes em `tests/integration/**/*.test.ts` contra o Supabase local; o `globalSetup` confere se o Supabase está no ar e reaplica as migrações do zero |
| Playwright | `playwright.config.ts` | Testes em `e2e/**/*.spec.ts`, com `next build` + `next start` contra o Supabase local e o capturador de emails do Supabase local |
| Supabase local | `supabase/config.toml` | Banco, autenticação e capturador de emails no Docker |
| Cobertura | `vitest.config.ts` | v8, linhas de `src/` (sem gerados), limite de 80% |

## Pré-requisitos

- **Docker:** precisa estar ligado. O Docker 29 está instalado nesta máquina.
- **Supabase local:** precisa estar no ar com `npx supabase start`, rodado uma vez antes dos testes de integração e de ponta a ponta. O comando está como `npm run db:start`.
- **Variáveis locais:** o `.env.local` de teste é gerado a partir da saída de `npx supabase status`, com o passo a passo em `docs/operacao/ambientes.md`. Os testes de unidade não precisam dele.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto e cobrem só a U1.

| Nível | Comando |
|---|---|
| Unidade do domínio e da plataforma | `npx vitest run --project unit src/shared-kernel src/account src/organizers src/categories src/ledger src/platform` |
| Componentes de tela | `npx vitest run --project unit src/ui-kit src/app` |
| Integração (RLS, restrições, repositórios, servidor) | `npx vitest run --project integration tests/integration/u1` |
| Ponta a ponta | `npx playwright test e2e/u1` |

**Antes do primeiro teste:** o comando que prova que o executor está pronto (Step 2) é `npx vitest run --project unit src/shared-kernel --passWithNoTests`.

## Metas de cobertura

- **Piso do projeto:** 80% de linhas, conforme o Testing Contract e `team.md`.
  - O piso vale para o projeto inteiro. A Build and Test o confere sobre a suíte completa, com `npx vitest run --coverage`, que é a etapa de cobertura do `npm run verify`.
  - Ele fica num comando próprio, sem nada depois dele.
  - Os comandos desta unidade, acima, não aplicam o piso.
- **Limite configurado:** o limite de 80% fica em `vitest.config.ts` e nunca é reduzido para fazer uma etapa passar.
- **Volume:** de 5 a 8 testes por componente, mais os testes de integração das fronteiras e os de ponta a ponta exigidos pelos requisitos. São cerca de 115 testes no total.

## Simulações

- **Testes de unidade do domínio:** usam portas falsas em memória, como um repositório em memória e um barramento real sem banco. O domínio não importa nada do Supabase nem do driver.
- **Testes de componente:** recebem os dados prontos por propriedades e simulam só as ações do servidor.
- **Testes de integração e de ponta a ponta:** não simulam o banco nem a autenticação. Usam o Supabase local real, porque o que eles provam é o RLS e o fluxo de sessão.
- **Relógio:** o fuso e a data ("hoje" e 23h30 de 30/11) são controlados pelo relógio falso do Vitest, nunca pela data da máquina.

## Dados de teste

- **Banco a cada execução:** o `globalSetup` da integração reaplica as migrações do zero a cada execução.
- **Isolamento entre arquivos:** cada arquivo de teste cria as suas pessoas com emails únicos (`a-<uuid>@teste.local`), sem depender de outro arquivo.
- **Ponta a ponta:** cria as contas pelo cadastro real e lê o link de confirmação no capturador do Supabase local.
- **Dados reais:** nenhum teste usa dados reais, e nenhum fala com homologação ou produção. A conferência de homologação é do `deliver.yml` (`cicd-pipeline.md`).
