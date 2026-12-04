# Instruções de Testes de Integração — Orçabeto (U1 a U7)

**Entradas:**
- `unit-test-instructions.md` e `code-summary.md` das sete unidades.
- Os contratos entre unidades em `inception/contract-design/`: portas versionadas e eventos em processo.
- `vitest.config.ts` (projeto `integration`) e `playwright.config.ts`.

A integração deste projeto tem dois níveis:
- **Integração com o banco** (Vitest, projeto `integration`): o código real contra o Supabase local. Prova o Row Level Security, as funções restritas, os eventos na mesma transação e as metas de tempo.
- **Ponta a ponta** (Playwright, Chromium de verdade): a aplicação compilada (`next build` + `next start`) contra o mesmo Supabase local, com o capturador de emails.

Nenhum dos dois fala com homologação, produção, Google ou a API de gerenciamento do Supabase.

## Preparação do ambiente

1. Docker ligado.
2. `npm run db:start`: sobe o Supabase local e grava o `.env.local`.
3. Rode a integração num shell com `openssl` no PATH (Git Bash no Windows), por causa de `tests/integration/u7/restore.test.ts`.
4. O `globalSetup` da integração (`tests/integration/global-setup.ts`) confere se o Supabase está no ar e reaplica as 14 migrações do zero a cada execução. Os arquivos rodam um depois do outro (`fileParallelism: false`), porque dividem o mesmo banco.
5. Cada arquivo cria as próprias pessoas com emails únicos. Nenhum arquivo depende de outro.

## Cenários entre unidades

Os contratos ligam as unidades por portas (`*PortV1`) e por eventos publicados na transação de quem chama. Cada cenário abaixo cruza pelo menos duas unidades e está coberto pelos arquivos indicados.

| # | Cenário | Unidades | Testes |
|---|---|---|---|
| 1 | **Ativação:** `AccountActivated` cria o Pessoal, a participação de dona e as categorias padrão, tudo ou nada, com o aceite da política (BR21.3) | U1, U2, U7 | `u1/server.test.ts`, `u7/server.test.ts`, `src/account/application/activate-person.test.ts` |
| 2 | **Isolamento por RLS em toda tabela:** não membro não lê nem grava; o catálogo de tabelas confere que nenhuma tabela nova ficou sem política | U1 a U7 | `u1/rls.test.ts` (catálogo), `u2/rls`, `u3/rls`, `u4/rls`, `u6/rls`, `u7/rls` |
| 3 | **Sessão viva em toda transação:** sair, trocar a senha ou excluir a conta impede leitura e escrita de todas as unidades | U7 com U1 a U6 | `u7/live-session.test.ts`, `u1/person-transaction.test.ts` |
| 4 | **Registro com categoria e ordem de uso:** o Ledger conta o uso para as Categorias, com queda para a ordem padrão | U2, U4 | `u2/usage.test.ts`, `u2/server.test.ts` |
| 5 | **Organizador compartilhado:** convite, aceite, autor nos lançamentos e "ex-membro" | U3, U4 | `u3/functions.test.ts`, `u3/server.test.ts`, `u3/repositories.test.ts` |
| 6 | **`OrganizerDeleted`:** Categorias, Ledger e Divisão limpam na mesma transação, tudo ou nada, e repetir não falha | U2, U3, U4, U6 | `u2/cleanup.test.ts`, `u4/events.test.ts`, `u6/events.test.ts` |
| 7 | **`MembershipEnded`:** a saída de um membro congela os meses fechados da Divisão | U3, U6 | `u6/freeze.test.ts`, `u6/events.test.ts` |
| 8 | **Resumo e exportação:** leituras agregadas do Ledger pelas portas, com saldos de vários organizadores | U4, U5 | `u5/ledger-reads.test.ts`, `u5/overview.test.ts`, `u5/export.test.ts` |
| 9 | **Total dividido:** a Divisão lê o total do Ledger e grava as cotas em centavos | U4, U6 | `u6/repositories.test.ts`, `u6/functions.test.ts` |
| 10 | **`AccountDeleted`:** Organizers (posse, Pessoal, convites), cartões, Divisão e Auth numa só transação, tudo ou nada | U3, U4, U6, U7 | `u3/account-deleted.test.ts`, `u7/deletion.test.ts`, `u7/deletion-feasibility.test.ts` |
| 11 | **Restaurar um backup não traz de volta contas excluídas** | U7 com U1 a U6 | `u7/restore.test.ts`, `u7/jobs.test.ts` |

## Comandos

| O que | Comando |
|---|---|
| Toda a integração com o banco | `npx vitest run --project integration` |
| Uma unidade | `npx vitest run --project integration tests/integration/u4` |
| Só os testes de tempo | `npx vitest run --project integration -t "NFR1"` |
| Toda a ponta a ponta | `npx playwright test` |
| Uma unidade, ponta a ponta | `npx playwright test e2e/u7` |
| Script da esteira (Auth) | `node --test scripts/check-auth-config.test.mjs` |

## Ponta a ponta (Playwright)

- **Navegador:** Chromium do Playwright, um navegador real; não é jsdom.
- **Projetos:** perfil de celular (Pixel 7) para os fluxos; "Desktop Chrome" para os testes de teclado, porque a emulação de celular não leva o foco por Tab.
- **Servidor:** `npm run build && npm run start`, conferido em `/api/saude` antes do primeiro teste.
- **Emails:** lidos pela API HTTP do capturador local (`tests/support/mail.ts`).
- **Acessibilidade:** os arquivos `a11y*.spec.ts` rodam o axe com as regras WCAG 2.1 AA em cada tela das unidades.
- **Conferência de homologação:** `e2e/homologacao/entrega.spec.ts`, com `playwright.homologacao.config.ts`, só roda na etapa 7 do `deliver.yml`, depois do primeiro merge em `develop`. Ela não faz parte desta etapa.

## Resultados esperados

- Integração: 48 arquivos verdes, inclusive os testes de tempo (NFR1.4, NFR1.5, NFR1.8, NFR1.11, NFR1.13 a NFR1.16, NFR1.18 a NFR1.23, NFR1.25 e NFR1.26).
- Ponta a ponta: 56 testes verdes no Chromium.
- Os resultados desta execução estão em `test-results.md`.

## Limpeza

- O banco local é recriado na próxima execução da integração. Não há limpeza manual.
- O `e2e/global-setup.ts` limpa as tentativas e os contadores de convite antes da ponta a ponta.
- `npx supabase stop` desliga o Supabase local quando você terminar.
