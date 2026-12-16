# Plano de Código — U1 Fatia fina (`u1-walking-skeleton`)

## Summary

- Builds: a fatia fina do produto. Inclui criar conta e entrar com email, o espaço "Pessoal" criado na primeira entrada, registrar um gasto pelo caminho mínimo e vê-lo na lista do mês. Tudo com Row Level Security, publicado pela Vercel com o banco em São Paulo.
- Touches: `package.json`, `src/` (Next.js, SharedKernel, Account, Organizers, Categories, Ledger, UiKit, plataforma), `supabase/` (configuração e migrações), `tests/`, `e2e/`, `.github/`, `vercel.json`, `scripts/`, `docs/operacao/`, mais três linhas no `.gitignore`.
- Tests: cerca de 115 testes, em quatro tipos:
  - cerca de 60 de unidade, do domínio e da plataforma;
  - cerca de 15 de componentes de tela;
  - cerca de 35 de integração contra o Supabase local, com RLS, não membro, colunas, referências e colisões;
  - 6 de ponta a ponta no navegador.

## Entradas

- Desenho funcional: `construction/u1-walking-skeleton/functional-design/` (`entities.md`, `rules.md` BR1.1–BR5.2, `functional-spec.md` F1–F6).
- NFR: `construction/u1-walking-skeleton/nfr-requirements/` e `nfr-design/`, com `security-design.md` como fonte das políticas, dos papéis e dos dois caminhos ao banco.
- Infraestrutura: `construction/u1-walking-skeleton/infrastructure-design/` (`infrastructure-specification.md`, `cicd-pipeline.md`, `monitoring-design.md`).
- Contratos: `inception/contract-design/contract-summary.md` (portas V1, eventos AsyncAPI, `Result`, pontos de extensão).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md`.
- Testing Contract: test-after, Standard, piso de 80% de linhas.

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after). Cada camada é implementada e, logo depois, os testes dela são escritos e rodados.
- **Histórias:** cada passo diz que histórias ou regras implementa.
- **Nomes:** os nomes de código ficam em inglês; os textos da interface, em português.

## Organização do código

**Módulos:**
- `src/shared-kernel/`, `src/account/`, `src/organizers/`, `src/categories/` e `src/ledger/`: um módulo por componente, com `domain/`, `application/`, `infrastructure/` e `contracts/` (ADR-001, contrato 7).
- `src/ui-kit/`: os padrões do Orçabeto e os pontos de extensão (contrato 8).
- `src/platform/`: acesso a dados, sessão, eventos, registrador, métricas e limitador.

**Telas:** `src/app/` traz as telas e as ações do servidor do Next.js.

**Testes:**
- `tests/integration/u1/`: testes de integração da U1.
- `e2e/u1/`: testes ponta a ponta da U1.
- Testes de unidade ao lado do código (`*.test.ts` e `*.test.tsx`).

**Apelido de importação:** `@/*` aponta para `src/*`, como os contratos já usam.

## Passos

### Step 1 — Estrutura do projeto e configuração de produção
- [x] Instalar as dependências de produção com o npm:
  - Next.js e React;
  - Tailwind CSS v4;
  - lucide;
  - o pacote oficial do Supabase para renderização no servidor e o cliente do Supabase;
  - Drizzle ORM com o driver Postgres;
  - a biblioteca de esquemas de validação.
- [x] Instalar as dependências de desenvolvimento com o npm:
  - TypeScript;
  - ESLint (com as regras do Next.js e de TypeScript);
  - Prettier;
  - drizzle-kit;
  - a CLI do Supabase como dependência do projeto.
- [x] Criar `tsconfig.json` em modo `strict` com o apelido `@/*`.
- [x] Criar `next.config.ts`, `eslint.config.mjs` e `.prettierrc`.
- [x] Iniciar o shadcn/ui com `npx shadcn init`, para usar o `shadcn` já presente no `package.json`.
- [x] Criar `src/app/layout.tsx` com Fraunces e Inter por `next/font/google`. Os arquivos das fontes são baixados no build e servidos pela própria aplicação (NFR7.3, Q5 de NFR Requirements).
- [x] Ajustar o `.gitignore`, que é seu, acrescentando três linhas: `.next/`, `.env*.local` e `coverage/`. Sem elas, segredos e saídas de build poderiam ir para o repositório (NFR4.1).
- Histórias: base de todas. Regras: NFR4.1, NFR7.3, NFR11.1.

### Step 2 — Preparar os testes e registrar os comandos
- [x] Criar `vitest.config.ts` com dois projetos:
  - `unit`, para os arquivos `src/**/*.test.ts(x)`, com jsdom nos arquivos `.tsx`;
  - `integration`, para os arquivos `tests/integration/**/*.test.ts`, com um `globalSetup` que confere se o Supabase local está no ar e reaplica as migrações do zero.
- [x] Configurar a cobertura v8 com limite de 80% de linhas sobre `src/`, sem os arquivos gerados (NFR11.1).
- [x] Criar `playwright.config.ts`. Ele sobe `next build` + `next start` contra o Supabase local e lê os emails pelo capturador do Supabase local.
- [x] Rodar `npx supabase init`, para criar `supabase/config.toml`.
- [x] Criar os scripts do `package.json`:
  - `test:unit`;
  - `test:integration`;
  - `test:e2e`;
  - `test:coverage`;
  - `db:start`;
  - `db:reset`;
  - `verify`.
- [x] Criar `scripts/verify.mjs`. Ele roda, em sequência, tipos, lint, formatação, unidade, integração, ponta a ponta e cobertura. Imprime o resultado de cada etapa e para na primeira falha, com código de saída diferente de zero (NFR11.2, NFR11.3).
- [x] Conferir que `npx vitest run --project unit src/shared-kernel` roda, ainda sem testes, e registrar os comandos em `unit-test-instructions.md`.
- Regras: NFR11.1, NFR11.2, NFR11.3.

### Step 3 — Modelo de dados: implementar
- [x] Criar o esquema Drizzle em `src/platform/db/schema.ts` e gerar a migração de tabelas em `supabase/migrations/` com drizzle-kit, com o prefixo de nome que a CLI do Supabase aceita. Tabelas do esquema `app`:
  - `app.user_profile`: `person_id` (chave, referência a `auth.users`), `display_name` (1–60), `email`, `activated_at` e `created_at`. Atende BR1.3, BR1.8 e a entidade UserProfile.
  - `app.organizer`: `id`, `name`, `kind` (`personal` ou `shared`), `personal_owner_id` (único, preenchido só quando `kind = 'personal'`, com checagem) e `created_at`. Atende BR2.1, NFR3.6 e a entidade Organizer.
  - `app.membership`:
    - colunas: `id`, `organizer_id`, `person_id`, `role` (`owner` ou `member`), `status` (`active` ou `ended`), `joined_at` e `last_used_at`;
    - índice único em `(organizer_id, person_id)` entre as `active`;
    - índices em `(person_id, status)` e `(organizer_id, status)`;
    - chave única `(organizer_id, id)`, que é o alvo da chave estrangeira composta.
    - Atende BR2.1, BR2.2, BR2.4 e NFR10.3.
  - `app.category`:
    - colunas: `id`, `organizer_id`, `name` (1–40), `kind` (`expense` ou `income`), `is_default`, `sort_order` e `archived_at`;
    - unicidade do nome normalizado (sem maiúsculas e sem acentos) por organizador e tipo;
    - chave única `(organizer_id, id, kind)`;
    - índice `(organizer_id, kind, sort_order)`.
    - Atende BR3.1, BR3.2 e a entidade Category.
  - `app.transaction`:
    - colunas: `id`, `organizer_id`, `kind`, `amount_cents` (inteiro, de 1 a 999.999.999), `category_id`, `occurred_on` (data), `description` (até 140, nulo na U1), `author_membership_id`, `idempotency_key` e `created_at`;
    - chave estrangeira composta `(organizer_id, category_id, kind)` para `category`;
    - chave estrangeira composta `(organizer_id, author_membership_id)` para `membership`;
    - unicidade de `(author_membership_id, idempotency_key)`;
    - índice `(organizer_id, occurred_on desc, created_at desc, id desc)`.
    - Atende BR4.1, BR4.4, BR4.5, BR4.6, BR4.8, NFR5.1 e NFR10.3.
- [x] Escrever à mão a migração de segurança `supabase/migrations/<timestamp>_u1_security.sql`:
  - Esquema `private` com as tabelas:
    - `private.auth_attempt`: `key_hash`, `action`, `window_start` e `count`, com chave primária em `(action, key_hash, window_start)`. Atende NFR3.7.
    - `private.request_metric`: `day`, `route`, `outcome` e `duration_ms`. Atende NFR13.5 e NFR13.6.
  - Papel `app_server`, com `LOGIN NOINHERIT NOBYPASSRLS`, membro de `authenticated` e sem privilégio em tabelas. A senha não fica no arquivo: entra pelo ambiente na criação (NFR4.4).
  - `ENABLE` e `FORCE ROW LEVEL SECURITY` em todas as tabelas de `app` e de `private`.
  - Função `app.is_active_member(organizer_id)`, `SECURITY DEFINER`, estável e com `search_path` fixo.
  - Políticas de ler e inserir de cada tabela, conforme a tabela de `security-design.md`, seção 3.
  - Privilégios de `authenticated`:
    - `SELECT` e `INSERT` nas tabelas;
    - `UPDATE` só em `membership.last_used_at` e `user_profile.display_name`;
    - nenhum `DELETE` na U1.
  - Funções `private.check_attempt`, `private.is_blocked` (só leitura, para conferir as falhas antes da entrada), `private.record_failure`, `private.health` e `private.record_metric`, todas `SECURITY DEFINER` e executáveis só por `app_server`.
- Histórias: US1.1, US1.5, US2.1, US3.4 e US4.8. Regras: BR5.1, NFR3.1, NFR3.2, NFR3.5, NFR3.6, NFR4.4 e NFR4.5.

### Step 4 — Modelo de dados: escrever e rodar os testes
- [x] Criar `tests/integration/u1/rls.test.ts`, que roda contra o Supabase local, com duas pessoas reais (A e B). Ele confere que:
  - o catálogo não tem tabela de `app` sem RLS ligado e forçado;
  - B não lê, não lista, não insere, não altera nem apaga dados de A em cada tabela;
  - uma transação sem identidade não lê nenhuma linha;
  - `app_server` sem trocar de papel não lê nenhuma tabela;
  - a pessoa não altera `role`, `status`, `organizer_id`, `email` nem `activated_at`.
- [x] Criar `tests/integration/u1/constraints.test.ts`. Ele confere que:
  - um lançamento com categoria ou participação de outro organizador é recusado;
  - uma categoria de outro tipo é recusada;
  - o valor 0 e o valor acima de 999.999.999 são recusados;
  - uma segunda participação `active` igual é recusada;
  - um segundo espaço pessoal da mesma pessoa é recusado.
- [x] Rodar `npx vitest run --project integration tests/integration/u1/rls.test.ts tests/integration/u1/constraints.test.ts`.
- Regras: NFR3.1, NFR3.2, NFR3.3, NFR3.5, NFR3.6, NFR4.4, NFR4.5 e AC4.8.2.

### Step 5 — Acesso a dados: implementar
- [x] Criar `src/platform/db/client.ts`: o pool do driver, com 1 conexão, sem consultas preparadas e com a URL do pooler em modo de transação (NFR10.2).
- [x] Criar `src/platform/db/person-transaction.ts`, com `withPersonTransaction(personId, work)`. Ela falha sem `personId`. Depois roda `BEGIN` e um `SELECT` com os dois `set_config` (papel e claims), executa o trabalho com `tx` e termina com `COMMIT` ou `ROLLBACK` (NFR4.3, NFR4.5).
- [x] Criar `src/platform/db/server-call.ts`, com `withServerCall`, que aceita só as cinco funções `private.*`.
- [x] Criar uma regra do ESLint que proíbe importar `client.ts` fora desses dois arquivos.
- [x] Criar `src/platform/events/`: o barramento de eventos no mesmo processo, que roda os assinantes em ordem, dentro de `tx`, e propaga a falha (contrato 5). Também cria os tipos dos cinco eventos V1 e o registro dos assinantes.
- Regras: NFR4.3, NFR4.5, NFR9.3 e o contrato 5.

### Step 6 — Acesso a dados: escrever e rodar os testes
- [x] Criar `src/platform/db/person-transaction.test.ts` (unidade), que confere a recusa sem `personId`, a ordem dos comandos e o `ROLLBACK` na falha.
- [x] Criar `src/platform/events/bus.test.ts`, que confere a ordem dos assinantes, a falha que desfaz tudo e os eventos em cadeia.
- [x] Criar `src/platform/events/catalog.test.ts`, que confere que os assinantes registrados no código batem com `x-subscribers` de cada canal do contrato 5. Uma cópia do bloco AsyncAPI fica em `src/platform/events/catalog.asyncapi.yaml`.
- [x] Criar `tests/integration/u1/person-transaction.test.ts`, que confere que a identidade vale só na transação e que a conexão volta limpa ao pooler.
- [x] Rodar os testes de unidade de `src/platform/` e o de integração acima.
- Regras: NFR4.5, NFR9.3 e o contrato 5.

### Step 7 — Repositórios: implementar
- [x] Criar os repositórios Drizzle dentro de `tx`:
  - `src/account/infrastructure/user-profile-repository.ts`, com gravar com `ON CONFLICT DO NOTHING RETURNING` e ler;
  - `src/organizers/infrastructure/organizer-repository.ts` e `membership-repository.ts`, com criar o espaço pessoal, a participação de dona, conferir a participação ativa, ler e gravar o último usado e listar os organizadores da pessoa;
  - `src/categories/infrastructure/category-repository.ts`, com criar a lista padrão, validar e ler nomes;
  - `src/ledger/infrastructure/transaction-repository.ts`, com gravar com `ON CONFLICT DO NOTHING RETURNING`, ler pela chave e listar o mês por cursor.
- Regras: BR1.8, BR2.1, BR2.4, BR3.1, BR4.6 e BR4.8.

### Step 8 — Repositórios: escrever e rodar os testes
- [x] Criar `tests/integration/u1/repositories.test.ts`, que confere:
  - as gravações com conflito sem abortar a transação;
  - a lista em ordem e a paginação de 50 por cursor;
  - o índice usado na lista com 10.000 lançamentos;
  - a lista com 1.000 lançamentos no mês em até 300 ms;
  - duas ativações simultâneas que criam um espaço só;
  - dois registros simultâneos com a mesma chave que criam um lançamento só.
- [x] Rodar `npx vitest run --project integration tests/integration/u1/repositories.test.ts`.
- Regras: NFR1.4, NFR3.6, NFR9.4 e NFR10.3.

### Step 9 — Regras de negócio: implementar
- [x] Criar `src/shared-kernel/`, com:
  - `Money` em centavos inteiros, que recusa valores não inteiros e somas acima do inteiro seguro;
  - `MonthRef` no fuso America/Sao_Paulo;
  - a formatação `R$ 1.234,56` com `Intl.NumberFormat('pt-BR')`;
  - `parseAmountInput`, em que "50" vira 5000 e 12,345 vira 1234;
  - `contracts/result.v1.ts`.
  - Regras: BR4.1, BR4.2, BR4.4 e NFR5.1.
- [x] Criar as portas V1 em `contracts/` de cada módulo, exatamente como no contrato: `AccountPortV1` (`getCurrentPerson`), `OrganizersPortV1` (as quatro operações da U1), `CategoriesPortV1` (`validateForTransaction` e `getCategoryNames`) e `LedgerPortV1` (`listMonthTransactions`).
- [x] Criar os casos de uso de Account: `activatePerson`, que grava o perfil e publica `AccountActivated` só se gravou (BR1.8). A validação de cadastro fica em `domain/`: email (BR1.1), senha de 8 com letra e número (BR1.2) e nome (BR1.3).
- [x] Criar os casos de uso de Organizers:
  - assinante de `AccountActivated`, que cria o "Pessoal", a dona e publica `OrganizerCreated` (BR2.1);
  - `requireActiveMembership`, que devolve `NOT_FOUND` para quem não é membro (BR2.2);
  - último usado (BR2.4).
- [x] Criar os casos de uso de Categories: assinante de `OrganizerCreated`, que cria as 15 categorias padrão na ordem de Q1 (BR3.1), e `validateForTransaction` (BR3.2).
- [x] Criar os casos de uso de Ledger:
  - `recordTransaction` com participação, categoria, valor, chave contra duplicados (compara tipo, valor, categoria e organizador), data de Brasília e último usado (BR4.1, BR4.4, BR4.5, BR4.6, BR4.7);
  - `listMonthTransactions` (BR4.8, BR4.11).
- Histórias: US1.1, US1.5, US2.1, US3.4 e US4.8.

### Step 10 — Regras de negócio: escrever e rodar os testes
- [x] Criar os testes de unidade de cada módulo, de 5 a 8 por componente:
  - `src/shared-kernel/*.test.ts`: limites de `Money`, 23h30 de 30/11 em novembro, formatação e a digitação de 12,345;
  - `src/account/**/*.test.ts`: BR1.1–BR1.3 e ativação única;
  - `src/organizers/**/*.test.ts`: espaço único e `NOT_FOUND` para não membro;
  - `src/categories/**/*.test.ts`: ordem padrão e categoria arquivada, de outro tipo ou de outro organizador;
  - `src/ledger/**/*.test.ts`: chave repetida com os mesmos dados ou com dados diferentes, a data no fuso e a ordem da lista.
- [x] Rodar `npx vitest run --project unit src/shared-kernel src/account src/organizers src/categories src/ledger`.
- Regras: BR1.1–BR4.11.

### Step 11 — Servidor (ações, rotas e plataforma): implementar
- [x] Criar `src/platform/auth/`:
  - o cliente do Supabase Auth só de servidor, com os cookies `HttpOnly`, `Secure`, `SameSite=Lax` gravados pelo servidor;
  - a validação local do token pela assinatura, com consulta ao provedor quando as chaves vencem;
  - `getIdentity()`, que devolve `personId`, o email verificado e o nome.
  - Regras: NFR14.1 e NFR4.2.
- [x] Criar `src/middleware.ts`, que renova a sessão, gera o identificador de correlação e o devolve no cabeçalho.
- [x] Criar `src/platform/http/origin.ts`, que confere a origem contra `APP_ORIGIN` em toda ação que altera dados (NFR14.2).
- [x] Criar `src/platform/rate-limit/`, que aplica os limites da seção 2 de `security-design.md`: o resumo HMAC das chaves e o endereço real pelo cabeçalho da Vercel (NFR3.7).
- [x] Criar as ações do servidor:
  - `src/app/(auth)/actions.ts`, com `signUp`, `signIn` e `resendConfirmation`, com as mensagens de BR1.4, BR1.5 e BR1.7;
  - a rota `src/app/auth/confirmar/route.ts`, que confere o resumo do token, grava a sessão, chama `activatePerson` e redireciona (R-08).
- [x] Criar a ação `src/app/(app)/actions.ts` (`recordTransaction`) e o carregamento da lista do mês na página do início.
- [x] Criar `src/app/api/saude/route.ts` (NFR9.6).
- [x] Criar `src/platform/log/`, com o registrador de lista fechada de campos (NFR13.1), a resposta genérica com correlação (NFR13.2) e a métrica gravada depois da resposta por `private.record_metric` (NFR13.5, NFR13.6).
- [x] Configurar os cabeçalhos de segurança no `next.config.ts`: CSP só com a própria origem, HSTS, `nosniff`, `Referrer-Policy` e `frame-ancestors` (NFR7.3).
- Histórias: US1.1, US1.5, US2.1, US3.4 e US4.8.

### Step 12 — Servidor: escrever e rodar os testes
- [x] Criar os testes de unidade de `src/platform/log/` (nenhum dado pessoal sai, mesmo forçado), de `src/platform/http/origin.ts` e de `src/platform/rate-limit/` (chaves e limites).
- [x] Criar `tests/integration/u1/server.test.ts`, contra o Supabase local. Ele confere:
  - o cadastro e a entrada com as mensagens que não revelam a conta;
  - o email não confirmado;
  - a confirmação por `/auth/confirmar` sem o cookie do cadastro, usando o link lido no capturador;
  - o link já usado;
  - o limite de 5 falhas por email e endereço, e o reenvio a cada 60 s;
  - a recusa de origem;
  - a saúde com 200 e com 503;
  - `recordTransaction` com `NOT_FOUND` para não membro.
- [x] Rodar os testes de `src/platform/` e `npx vitest run --project integration tests/integration/u1/server.test.ts`.
- Regras: NFR3.7, NFR7.4, NFR9.6, NFR13.1, NFR13.2, NFR14.1, NFR14.2, AC1.1.1, AC1.1.2, AC1.1.3 e AC4.8.3.

### Step 13 — Telas: implementar
- [x] Criar `src/ui-kit/tokens.css` com os tokens do Orçabeto nos temas claro e escuro.
  - O tema segue o aparelho.
  - Há um único seletor de tema escuro. Isso resolve a inconsistência de `[data-theme="dark"]` e `.dark` do design system.
  - O token `--gold` e a variante `gold` foram corrigidos para a sintaxe do Tailwind v4.
- [x] Criar os componentes da UiKit: Button, `AmountField` (nunca passa de 2 casas, AC2.1.3), QuickAdd no caminho mínimo, TransactionRow e os estados de vazio, carregando e erro.
- [x] Criar `src/ui-kit/contracts/extension-points.v1.ts` (contrato 8), com o registro da aba "Lançamentos" e do item de nome e email do Perfil.
- [x] Criar as telas:
  - T1 só com email, com os campos email, senha e "Como você quer ser chamado?", a validação ao sair do campo, "Confirme seu email para entrar." e "Reenviar link";
  - T3/T5: o início com a lista do mês agrupada por dia, 50 por vez, os estados de vazio, carregando e erro (BR4.8–BR4.10) e o botão (+);
  - T4: o registro rápido com valor, Saída, as 5 primeiras categorias de despesa mais "Mais", "Registrar" e "Salvando…", que fecha com o aviso "Gasto registrado.";
  - o topo com o nome do organizador e o acesso ao Perfil;
  - o Perfil (T13) com nome e email.
- [x] Usar a coluna de 480 px no computador e acrescentar `data-testid` nos elementos interativos.
- Histórias: US1.1, US1.5, US2.1 e US3.4. Regras: NFR8.1 e FR10.1–FR10.3.

### Step 14 — Telas: escrever e rodar os testes
- [x] Criar os testes de componente (Vitest com jsdom) de `AmountField`, QuickAdd, TransactionRow, dos estados e do formulário de cadastro: validação ao sair do campo, botão desabilitado com R$ 0,00 e "Digite um valor".
- [x] Criar os testes ponta a ponta `e2e/u1/`:
  - `demo.spec.ts`: criar conta, ler o link no capturador, confirmar, ver o "Pessoal" vazio, registrar R$ 50,00 em Alimentação e vê-lo no topo com a data de hoje;
  - `keyboard.spec.ts`: o mesmo caminho só com o teclado;
  - `a11y.spec.ts`: o axe sem violação AA nas telas da U1;
  - `privacy.spec.ts`: as marcações do cookie, nenhum token no armazenamento local, nenhuma requisição a outros domínios, nenhuma URL com email, nome ou valor e nenhuma variável privada no pacote do navegador;
  - `minimal-path.spec.ts`: o registro em exatamente três ações (NFR2.1);
  - `failure.spec.ts`: a rede cortada no registro mantém os campos e a mesma chave.
- [x] Rodar `npx vitest run --project unit src/ui-kit src/app` e `npx playwright test e2e/u1`.
- Regras: NFR2.1, NFR4.2, NFR7.2, NFR7.3, NFR8.1, NFR9.1, NFR14.1, AC1.5.1, AC1.5.2, AC2.1.1, AC2.1.2, AC2.1.3, AC3.4.1, AC3.4.3 e AC4.8.1.

### Step 15 — Configuração de ambiente, build e entrega
- [x] Criar `.env.example` só com os nomes das variáveis de `infrastructure-specification.md`.
- [x] Criar `vercel.json`, com as funções em `gru1` e a publicação automática por push desligada.
- [x] Ajustar `supabase/config.toml`:
  - confirmação de email obrigatória;
  - limites do provedor;
  - o servidor de email lido do ambiente;
  - o modelo `supabase/templates/confirmation.html` apontando para `/auth/confirmar` com o resumo do token.
- [x] Criar `.github/workflows/ci.yml` (etapas 1–4) e `.github/workflows/deliver.yml` (etapas 5–7: migrar, publicar e conferir, com Lighthouse em homologação e a verificação `entrega-homologacao` ou `entrega-producao`), conforme `cicd-pipeline.md`. A varredura de segredos roda com uma ação de varredura de código aberto.
- [x] Criar `.github/pull_request_template.md` com a caixa do backup.
- [x] Criar `scripts/backup.sh`, que faz o despejo dos esquemas `app` e `auth` pelo pooler em modo de sessão, criptografa com a senha do ambiente e mantém 4 cópias (NFR12.1).
- Regras: NFR4.1, NFR6.1, NFR6.2, NFR7.5, NFR9.5, NFR11.4, NFR12.1 e R-08.

### Step 16 — Documentação e rastreabilidade
- [x] Criar os passo a passos em `docs/operacao/`:
  - `ambientes.md`: projetos, regiões, variáveis, proteção das branches, a conta de teste de homologação e o provedor de email;
  - `segredos.md`;
  - `volta-atras.md`;
  - `backup.md`;
  - `observabilidade.md`, com a consulta dos indicadores.
- [x] Preencher `traceability.json` com cada AC, `NFR` e `BR` da U1, apontando para o arquivo que o implementa ou testa.
- Regras: NFR12.1, NFR13.5 e a rastreabilidade.

## Fora deste plano

- **Pendências conferidas no B1, com você:**
  - criar os projetos;
  - escolher o provedor de email;
  - conferir se a Vercel do plano gratuito aceita `gru1`;
  - conferir o prazo de pausa do Supabase.

  O código e os passo a passos ficam prontos, e a publicação real usa as suas contas.
- **Teste de uso:** a medida com pessoas de NFR2 e AC2.1.4 fica para o teste de uso, depois da abertura.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A), em vez de TDD ou de uma cadência mista para as regras de acesso.\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso (Q6). O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:12cf4f2fabeb377efd2d8d2258270351f6c975c791a704c65070b41a1b2f3102",
  "contract_sha256": "sha256:2f74a3133f22e1a1dc327aab3a0fc6b17e6c0cea5db1de02f4cc4be2ea3a353a"
}
```
