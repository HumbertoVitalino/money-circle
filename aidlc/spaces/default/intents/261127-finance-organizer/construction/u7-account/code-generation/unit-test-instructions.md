# Instruções de Teste — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- O plano: `code-generation-plan.md`, Steps 2, 4 a 11.
- O Testing Contract: test-after, estratégia Standard, piso de 80% de linhas.
- As ferramentas da U1: Vitest (projetos `unit` e `integration`), Supabase local no Docker, Playwright com axe e o executor de testes do Node (`node --test`) para o script da esteira. Nenhuma dependência nova.

## Framework e configuração

Os mesmos da U1 à U6 (`vitest.config.ts`, `playwright.config.ts`, `supabase/config.jsonc`). A U7 muda a configuração local do Auth em `supabase/config.jsonc` (token de 900 s, endereços de volta, limite de emails, modelo de recuperação), que os testes de integração e de ponta a ponta usam.

## Pré-requisitos

- Docker ligado.
- Supabase local no ar e `.env.local` gerado: `npm run db:start` (ou `npm run db:reset` depois de mudar `config.jsonc`). O `.env.local` passa a trazer `SESSION_META_SECRET` e `PRIVACY_CONTACT_EMAIL` de teste.
- O `globalSetup` de integração reaplica as migrações do zero, inclusive as duas da U7, com o pg_cron.

## Comandos desta unidade

Todos rodam a partir da raiz do projeto.

| Nível | Comando |
|---|---|
| Unidade (domínio, textos legais, casos de uso do Account, plataforma, registrador) | `npx vitest run --project unit src/account src/platform src/testing` |
| Servidor e telas | `npx vitest run --project unit src/proxy.test.ts "src/app/(auth)" src/app/auth "src/app/(app)/perfil" src/app/antes-de-comecar src/app/api/saude src/ui-kit/LegalDocumentDialog src/ui-kit/PolicyAcceptance src/ui-kit/ThemeSelector src/ui-kit/DeleteAccountDialog` |
| Integração da U7 (viabilidade, RLS, funções, tarefas, sessão viva, repositórios, exclusão, servidor, restauração) | `npx vitest run --project integration tests/integration/u7` |
| Script da esteira | `node --test scripts/check-auth-config.test.mjs` |
| Ponta a ponta | `npx playwright test e2e/u7` |

**Antes do primeiro teste:** `npx vitest run --project unit src/account src/platform` prova que o executor está pronto.

**Depois da mudança de `withPersonTransaction` (Step 5):** como ela toca os chamadores da U1 à U6, o Step 5 também roda `npx vitest run --project integration tests/integration` uma vez, para provar que nada quebrou. Esse comando é do Step 5, não desta unidade na Build and Test.

As pastas de telas acima são os nomes previstos; se o código usar outros, o comando é corrigido no `code-summary.md` com o caminho real.

## Metas de cobertura

- Piso do projeto de 80% de linhas, em `vitest.config.ts`, conferido sobre a suíte completa pela Build and Test e pela etapa de cobertura do `npm run verify`. Não é alterado. Os comandos acima, só da U7, não julgam esse piso.
- Volume: cerca de 120 testes (50 de unidade, 18 de componentes e telas, 42 de integração e 9 de ponta a ponta), de 5 a 8 por componente.
- Metas de tempo medidas nos testes de integração: exclusão abaixo de 3 s no servidor com organizadores e lançamentos (NFR1.26).

## Simulações

- **Casos de uso:** repositórios em memória de `src/testing/in-memory.ts`, ampliados com aceites e exclusões, e o barramento de eventos real com as reações em memória.
- **Relógio:** o catálogo legal, o `session_meta` e o limitador recebem o relógio por parâmetro, para testar 720 h, 1 h, vigência futura e o fuso de Brasília sem esperar.
- **Supabase Auth:** nos testes de unidade, um cliente falso com `signUp`, `signInWithOAuth`, `exchangeCodeForSession`, `verifyOtp`, `updateUser`, `resetPasswordForEmail` e `signOut`. Na integração, o Auth local real; a identidade Google é criada em `auth.users` e `auth.identities` como dono do banco.
- **Sessões:** `liveSession(person)` grava uma linha em `auth.sessions` e devolve `{ personId, sessionId }`; apagar a linha simula Sair, troca de senha ou exclusão.
- **Concorrência:** duas conexões do Supabase local pedindo a exclusão ao mesmo tempo.
- **API de gerenciamento:** `check-auth-config` recebe uma resposta simulada, com campos de segredo preenchidos, para provar que não os imprime.
- **Emails:** o capturador local do Supabase recebe o email de recuperação nos testes de ponta a ponta.

## Dados de teste

- Cada arquivo cria as suas pessoas com emails únicos.
- O teste de restauração usa um banco de teste próprio, criado e apagado pelo próprio teste, para não mexer no banco dos outros testes.
- Nenhum dado real; nada fala com homologação, produção, Google ou a API de gerenciamento.
