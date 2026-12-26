# Instruções de Teste — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4, 6, 8, 10, 12 e 13.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1: Vitest, Supabase local no Docker e Playwright, mais o capturador de emails do Supabase local, agora com a porta SMTP exposta.

## Framework e configuração

Os mesmos da U1 (`vitest.config.ts`, `playwright.config.ts`, `supabase/config.jsonc`). A U3 habilita `smtp_port: 54325` no `supabase/config.jsonc`, e o `scripts/local-env.mjs` grava as variáveis SMTP locais.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar e `.env.local` gerado: `npm run db:start`. Depois de mudar o `supabase/config.jsonc`, rode `npx supabase stop` e `npm run db:start` de novo.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (domínio, casos de uso, adaptador de email, eventos) | `npx vitest run --project unit src/organizers src/platform/events` |
| Servidor e telas | `npx vitest run --project unit "src/app/(app)/membros" "src/app/convite" src/ui-kit/OrganizerSwitcher src/ui-kit/ConfirmDialog` |
| Integração (RLS, funções, migração, concorrência, email, exclusão de conta, servidor) | `npx vitest run --project integration tests/integration/u3` |
| Ponta a ponta | `npx playwright test e2e/u3` |

**Antes do primeiro teste:** `npx vitest run --project unit src/organizers` prova que o executor está pronto.

As pastas de telas acima são os nomes previstos; se o código usar outros, o comando é corrigido no `code-summary.md` com o caminho real.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado.
- Volume: cerca de 95 testes (35 de unidade, 15 de componentes e telas, 38 de integração e 7 de ponta a ponta).

## Simulações

- **Casos de uso:** repositórios falsos em memória e um enviador de email falso que registra as mensagens.
- **Adaptador SMTP:** o teste de unidade usa um transporte falso para simular falha e demora. O teste de integração envia de verdade ao capturador local.
- **Integração e ponta a ponta:** Supabase local real. Os emails são lidos pela API HTTP do capturador, com `tests/support/mail.ts`.
- **Relógio:** convites vencidos são simulados com o relógio falso do Vitest nos testes de unidade, e gravando `sent_at` e `expires_at` no passado, pelo dono das migrações, nos testes de integração.

## Dados de teste

- O `globalSetup` reaplica as migrações do zero.
- Cada arquivo cria as suas pessoas com emails únicos.
- O teste de apagar organizador grande insere 5.000 lançamentos e os apaga pelo dono das migrações, no papel do Ledger, que só chega com a U4.
- Nenhum dado real; nada fala com homologação ou produção, e nenhum email sai da máquina.
