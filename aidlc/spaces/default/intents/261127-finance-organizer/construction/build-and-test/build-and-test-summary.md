# Resumo do Build and Test — Orçabeto (U1 a U7)

**Entradas:**
- Os artefatos de `nfr-requirements/`, `nfr-design/` e `code-generation/` das sete unidades, inclusive o Testing Contract de cada plano: test-after, estratégia Standard e piso de 80% de linhas.
- `build-instructions.md`, `integration-test-instructions.md`, `test-results.md` e `cross-unit-traceability.md`, nesta pasta.

## Resultado

| Item | Resultado |
|---|---|
| Build de produção (`next build`) | OK |
| `npm run verify` (7 etapas) | **OK**, código de saída 0 |
| Unidade e componentes | 1.024/1.024 |
| Integração (Supabase local) | 457/457 |
| Ponta a ponta (Chromium real) | 56/56 |
| Cobertura de linhas do projeto | **88,18%** (piso de 80%, não alterado) |
| Rastreabilidade entre unidades | PASS, na 2ª execução |
| Metas mensuráveis | 204 linhas: **181 Met**, **22 Unverified**, **1 N/A**, **0 Not Met** |
| Retornos à Code Generation | Nenhum |

## Correções feitas nesta etapa

1. **Lint:** `RecoveryForm.tsx` atualizava o estado dentro de um efeito. O campo de email virou não controlado; a regra do ESLint continua ligada.
2. **Formatação:** 39 arquivos da U7 passaram pelo Prettier, sem mudança de lógica.
3. **Testes novos:** NFR1.26 (exclusão da conta abaixo de 3 s com 10.000 lançamentos, 5 compartilhados e 24 meses fechados) e a parte de integração de NFR1.25 (cada tela da U7 abaixo de 1 s).
4. **Registros de rastreabilidade:** NFR1.25 e NFR1.26 passaram a OK na U7; NFR11.1 a NFR11.4 entraram na U1.

## O que ficou Unverified, e por quê

Nenhuma meta foi medida e reprovada. As 22 que ficaram Unverified se dividem assim:

| Grupo | Metas | Motivo | Quem verifica |
|---|---|---|---|
| Medidas só em homologação | NFR1.1, NFR1.3, NFR1.7, NFR1.10, NFR1.12, NFR1.24 (homologação), NFR1.25 (homologação), NFR9.5, NFR13.4, NFR13.5, NFR13.6, NFR13.16 | A homologação ainda não existe | CI Pipeline (`deliver.yml`, etapa 7) e você, no B1 |
| Ambientes e provedores | NFR6.1, NFR6.2, NFR6.4, NFR7.5, NFR14.16 | Os projetos Supabase e Vercel e o provedor de SMTP ainda não foram criados | Você, no B1; o `auth-config.yml` confere o Auth |
| Tempo até o foco | NFR1.2, NFR1.6 | Os testes conferem que o campo recebe o foco, mas nenhum mede os 300 ms | Questão em aberto para você |
| Backup real | NFR12.1, NFR12.2 | O `backup.sh` é o roteiro do operador e não roda contra um banco real nesta etapa | Você, antes da abertura (B7) |
| Textos legais | NFR7.19 | Os textos v1 são rascunhos, à espera da sua revisão | Você, antes da liberação (`docs/operacao/liberacao.md`) |

## Riscos que continuam abertos (aceitos nos gates anteriores)

- BR21.21 (atualizar o email do perfil ao entrar) não foi construída.
- "Criar nova senha" com aceite pendente mostra "Antes de começar" com o endereço `/inicio`.
- `SESSION_META_SECRET` é conferido no primeiro uso, não na partida da aplicação.
- O CI nunca rodou no GitHub; nada foi commitado nesta etapa.

## Target Verification Matrix

Cada linha é uma meta mensurável dos requisitos não funcionais das sete unidades. O piso de 80% do Testing Contract é NFR11.1.

Legenda dos vereditos:
- **Met:** o teste citado em Evidence rodou nesta etapa e passou.
- **Unverified:** a meta não pôde ser medida aqui; Owning Stage diz quem a mede.
- **N/A:** a obrigação é de um estágio posterior deste plano.

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1.1 | U1 | LCP ≤ 3,0 s no 4G simulado pelo Lighthouse, em homologação | Não medido: a homologação ainda não existe | `deliver.yml` etapa 7 (Lighthouse) | ci-pipeline | Unverified |
| NFR1.2 | U1 | Do toque em (+) ao foco no valor ≤ 300 ms no celular simulado | O foco é conferido; o tempo não é medido | `e2e/u1/minimal-path.spec.ts` | code-generation (U1) | Unverified |
| NFR1.3 | U1 | Registrar ≤ 700 ms no p95 no servidor, em homologação | Não medido: depende da métrica de homologação | `src/platform/log/observe.ts` grava a duração | homologação (B1, você) | Unverified |
| NFR1.4 | U1 | Cada leitura traz no máximo 50 lançamentos (BR4.8). A consulta usa índice por organizador… | Teste passou | `tests/integration/u1/repositories.test.ts` | code-generation (U1) | Met |
| NFR1.5 | U2 | Contar o uso e ordenar leva até 300 ms no servidor, com 10.000 lançamentos da pessoa no o… | Teste passou | `tests/integration/u2/usage.test.ts` | code-generation (U2) | Met |
| NFR1.6 | U2 | Do toque em (+) ao foco no valor ≤ 300 ms, com os chips ordenados | O foco é conferido; o tempo não é medido | `e2e/u2/categories.spec.ts` | code-generation (U2) | Unverified |
| NFR1.7 | U2 | Ações de categoria ≤ 700 ms no p95 pela métrica | Não medido: depende da métrica de homologação | `src/platform/log/observe.ts` | homologação (B1, você) | Unverified |
| NFR1.8 | U3 | A lista de organizadores da pessoa sai em até 300 ms no servidor com 20 organizadores, me… | Teste passou | `tests/integration/u3/repositories.test.ts` | code-generation (U3) | Met |
| NFR1.9 | U3 | Do toque no organizador à tela do novo organizador, até 1 s no teste ponta a ponta com 4G… | Teste passou | `e2e/u3/switch.spec.ts` | code-generation (U3) | Met |
| NFR1.10 | U3 | Ações de organizador ≤ 700 ms no p95 pela métrica | Não medido: depende da métrica de homologação | `src/platform/log/observe.ts` | homologação (B1, você) | Unverified |
| NFR1.11 | U3 | Com 5.000 lançamentos e 10 membros, apagar termina em até 5 s no servidor, medido num tes… | Teste passou | `tests/integration/u3/repositories.test.ts` | code-generation (U3) | Met |
| NFR1.12 | U4 | Registrar avulso, recorrente ou 24x ≤ 700 ms no p95 pela métrica | Não medido: depende da métrica de homologação | `src/platform/log/observe.ts` | homologação (B1, você) | Unverified |
| NFR1.13 | U4 | Com 30 séries no organizador, garantir um mês já gravado leva até 50 ms; gravar 25 meses … | Teste passou | `tests/integration/u4/ensure-month.test.ts` | code-generation (U4) | Met |
| NFR1.14 | U4 | A meta de NFR1.4 (300 ms com 1.000 lançamentos no mês) vale com as marcas "recorrente" e … | Teste passou | `tests/integration/u4/repositories.test.ts` | code-generation (U4) | Met |
| NFR1.15 | U4 | `getMonthTotals` até 100 ms e `getMonthlyTotals` de 6 meses até 300 ms, com 10.000 lançam… | Teste passou | `tests/integration/u4/repositories.test.ts` | code-generation (U4) | Met |
| NFR1.16 | U4 | Com 5.000 lançamentos, 30 séries, 50 compras e 10 membros, até 5 s no servidor. | Teste passou | `tests/integration/u4/events.test.ts` | code-generation (U4) | Met |
| NFR1.17 | U5 | O BalanceCard e a primeira página da lista chegam numa única ida ao servidor; no servidor… | Teste passou | `src/monthly-overview/application/month-overview.test.ts`, `e2e/u5/performance.spec.ts` | code-generation (U5) | Met |
| NFR1.18 | U5 | Até 600 ms no servidor em 95% das vezes com 10.000 lançamentos e 30 séries no organizador… | Teste passou | `src/monthly-overview/application/month-overview.test.ts`, `tests/integration/u5/overview.test.ts` | code-generation (U5) | Met |
| NFR1.19 | U5 | Com 20 organizadores, os saldos chegam em até 300 ms no servidor, a mesma meta do seletor… | Teste passou | `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.test.tsx`, `tests/integration/u5/ledger-reads.test.ts` | code-generation (U5) | Met |
| NFR1.20 | U5 | Com 10.000 lançamentos em 3 organizadores e 10 anos de história, o arquivo fica pronto em… | Teste passou | `tests/integration/u5/export.test.ts`, `tests/integration/u5/ledger-reads.test.ts` | code-generation (U5) | Met |
| NFR1.21 | U6 | No servidor, até 400 ms em 95% das vezes com 10 membros e 10.000 lançamentos no organizad… | Teste passou | `tests/integration/u6/repositories.test.ts` | code-generation (U6) | Met |
| NFR1.22 | U6 | Até 300 ms no servidor em 95% das vezes. | Teste passou | `tests/integration/u6/repositories.test.ts` | code-generation (U6) | Met |
| NFR1.23 | U6 | Com 10 membros e 24 meses fechados, o congelamento acrescenta até 1 s à saída, medido em … | Teste passou | `tests/integration/u6/freeze.test.ts` | code-generation (U6) | Met |
| NFR1.24 (local) | U7 | Nenhuma consulta a mais ao banco para quem já aceitou | Teste passou | `src/proxy.test.ts`, `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR1.24 (homologação) | U7 | Início não sobe mais que 20 ms no p95 de 50 pedidos | Não medido: a homologação ainda não existe | roteiro de medição em `docs/operacao/observabilidade.md` | homologação (B1, você) | Unverified |
| NFR1.25 (integração) | U7 | Cada tela (Antes de começar, T2, Criar nova senha, Privacidade) < 1 s | As 4 abaixo de 1 s; o teste inteiro levou 383–452 ms em 3 rodadas | `tests/integration/u7/server.test.ts` (novo nesta etapa) | build-and-test | Met |
| NFR1.25 (homologação) | U7 | ≤ 300 ms no servidor no p95 de 50 pedidos | Não medido: a homologação ainda não existe | — | homologação (B1, você) | Unverified |
| NFR1.26 | U7 | Exclusão com 10.000 lançamentos, 5 compartilhados e 24 meses fechados < 3 s | Abaixo de 3 s; o teste inteiro, com a montagem, levou 1,47–1,72 s em 3 rodadas; 120 meses congelados | `tests/integration/u7/deletion.test.ts` (novo nesta etapa) | build-and-test | Met |
| NFR2.1 | U1 | Registro com exatamente 3 ações (valor, categoria, Registrar) | Teste passou; a medida com pessoas (< 10 s) fica para o teste de uso | `e2e/u1/minimal-path.spec.ts` | code-generation (U1) | Met |
| NFR2.2 | U2 | Com uma categoria entre as 5 primeiras, o registro continua com três ações (valor, catego… | Teste passou | `e2e/u1/minimal-path.spec.ts` | code-generation (U2) | Met |
| NFR2.3 | U3 | No organizador atual compartilhado, registrar continua com três ações, e o lançamento vai… | Teste passou | `e2e/u3/switch.spec.ts` | code-generation (U3) | Met |
| NFR2.4 | U4 | Os testes ponta a ponta da U1 e da U3 continuam passando: "Mais opções" fica recolhido po… | Teste passou | `src/ui-kit/QuickAdd/QuickAdd.test.tsx` | code-generation (U4) | Met |
| NFR2.5 | U6 | A seção "Dividida / Individual" vem com "Dividida" marcada e não pede toque; os testes po… | Teste passou | `src/ui-kit/QuickAdd/QuickAdd.test.tsx` | code-generation (U6) | Met |
| NFR2.6 | U7 | Nenhum passo novo depois da entrada; os testes ponta a ponta da U1 e da U4 continuam pass… | Teste passou | `e2e/u1/minimal-path.spec.ts` | code-generation (U7) | Met |
| NFR3.1 | U1 | Um teste de integração lista as tabelas do esquema da aplicação e falha se alguma estiver… | Teste passou | `tests/integration/u1/rls.test.ts` | code-generation (U1) | Met |
| NFR3.2 | U1 | Testes de integração com duas pessoas: a segunda não lê, não lista e não altera nada do e… | Teste passou | `supabase/migrations/20261128211700_u1_security.sql` | code-generation (U1) | Met |
| NFR3.3 | U1 | Os testes rodam no `npm run verify` contra o Supabase local. Uma tentativa que passa faz … | Teste passou | `tests/integration/u1/rls.test.ts` | code-generation (U1) | Met |
| NFR3.4 | U1 | Teste de unidade de cada caso de uso com um não membro; teste ponta a ponta que abre um o… | Teste passou | `src/organizers/application/organizers-port.ts` | code-generation (U1) | Met |
| NFR3.5 | U1 | Testes de integração: a pessoa cria o próprio espaço; não consegue criar participação em … | Teste passou | `tests/integration/u1/rls.test.ts` | code-generation (U1) | Met |
| NFR3.6 | U1 | Teste de integração que dispara duas ativações ao mesmo tempo e encontra um único espaço … | Teste passou | `tests/integration/u1/constraints.test.ts`, `tests/integration/u1/repositories.test.ts` | code-generation (U1) | Met |
| NFR3.7 | U1 | Teste de integração que passa do limite de entradas com senha errada e recebe a recusa; o… | Teste passou | `src/platform/rate-limit/limiter.test.ts`, `tests/integration/u1/server.test.ts` | code-generation (U1) | Met |
| NFR3.8 | U2 | Teste de unidade de cada caso de uso com um não membro. | Teste passou | `src/categories/application/manage-categories.test.ts` | code-generation (U2) | Met |
| NFR3.9 | U2 | Teste de integração tenta cada coluna proibida e um apagamento direto, como membro ativo,… | Teste passou | `tests/integration/u1/rls.test.ts`, `tests/integration/u2/rls.test.ts` | code-generation (U2) | Met |
| NFR3.10 | U2 | Teste de integração tenta as duas mudanças direto no banco, como membro ativo, e as duas … | Teste passou | `tests/integration/u2/rls.test.ts` | code-generation (U2) | Met |
| NFR3.11 | U2 | Testes de integração com duas pessoas, no `npm run verify`; uma tentativa que passa faz o… | Teste passou | `tests/integration/u2/rls.test.ts` | code-generation (U2) | Met |
| NFR3.12 | U3 | O teste da U1 que lista tabelas sem Row Level Security passa com a tabela nova; testes de… | Teste passou | `tests/integration/u3/rls.test.ts` | code-generation (U3) | Met |
| NFR3.13 | U3 | Testes de integração de cada caminho, como dona, como membro, como não membro e sem sessã… | Teste passou | `tests/integration/u3/functions.test.ts` | code-generation (U3) | Met |
| NFR3.14 | U3 | Testes no `npm run verify`; uma tentativa que passa faz o comando falhar. | Teste passou | `tests/integration/u3/rls.test.ts` | code-generation (U3) | Met |
| NFR3.15 | U3 | Teste de unidade do gerador; teste de integração que passa do limite e recebe a recusa. | Teste passou | `src/organizers/application/invitations.test.ts`, `src/organizers/domain/organizers-domain.test.ts` | code-generation (U3) | Met |
| NFR3.16 | U3 | Teste de integração que dispara envios em paralelo acima do limite e conta os enviados. | Teste passou | `tests/integration/u3/concurrency.test.ts` | code-generation (U3) | Met |
| NFR3.17 | U4 | O teste da U1 que lista tabelas sem Row Level Security passa; testes de integração com du… | Teste passou | `tests/integration/u4/rls.test.ts` | code-generation (U4) | Met |
| NFR3.18 | U4 | Testes de integração com dois membros do mesmo organizador: o segundo não lê a tabela de … | Teste passou | `tests/integration/u4/cards.test.ts`, `tests/integration/u4/rls.test.ts` | code-generation (U4) | Met |
| NFR3.19 | U4 | Testes no `npm run verify`. | Teste passou | `tests/integration/u4/rls.test.ts` | code-generation (U4) | Met |
| NFR3.20 | U4 | Testes de integração: inserção direta com autora alheia falha; o caminho restrito com sér… | Teste passou | `tests/integration/u4/functions.test.ts` | code-generation (U4) | Met |
| NFR3.21 | U4 | Testes de integração das regras de apagar e da limpeza, como dona, como membro e como não… | Teste passou | `tests/integration/u4/functions.test.ts` | code-generation (U4) | Met |
| NFR3.22 | U4 | Testes de integração: sem a marca, recusa; com a marca, apaga só os cartões dela e esvazi… | Teste passou | `src/account/application/on-account-deleted.test.ts`, `tests/integration/u4/functions.test.ts` | code-generation (U4) | Met |
| NFR3.23 | U5 | Testes de integração com duas pessoas: a segunda pede o Resumo e o saldo do organizador d… | Teste passou | `src/monthly-overview/application/monthly-overview-port.test.ts`, `tests/integration/u5/overview.test.ts` | code-generation (U5) | Met |
| NFR3.24 | U5 | Teste de integração: a pessoa sai de um compartilhado e exporta; nenhuma linha dele apare… | Teste passou | `src/monthly-overview/application/export-transactions.test.ts`, `tests/integration/u5/export.test.ts` | code-generation (U5) | Met |
| NFR3.25 | U5 | Teste de unidade com cada caractere inicial em descrição, organizador, categoria e autor,… | Teste passou | `src/monthly-overview/domain/csv.test.ts` | code-generation (U5) | Met |
| NFR3.26 | U6 | Teste de integração: o segundo membro lê a tabela diretamente e recebe só as próprias lin… | Teste passou | `tests/integration/u6/rls.test.ts` | code-generation (U6) | Met |
| NFR3.27 | U6 | Testes de integração nas quatro operações como não membro, como outro membro e como a pró… | Teste passou | `tests/integration/u6/rls.test.ts` | code-generation (U6) | Met |
| NFR3.28 | U6 | Testes de integração como membro, não membro e sem sessão; a resposta não tem o campo de … | Teste passou | `tests/integration/u6/functions.test.ts` | code-generation (U6) | Met |
| NFR3.29 | U6 | Testes de integração: chamar o congelamento numa participação ativa de outra pessoa, ou n… | Teste passou | `tests/integration/u6/functions.test.ts` | code-generation (U6) | Met |
| NFR3.30 | U7 | Teste de integração como outra pessoa e como não autenticado: ler, inserir, alterar e apa… | Teste passou | `tests/integration/u7/rls.test.ts` | code-generation (U7) | Met |
| NFR3.31 | U7 | Teste de integração: chamar a exclusão com a sessão de A nunca apaga nada de B; o `person… | Teste passou | `tests/integration/u7/deletion-feasibility.test.ts`, `tests/integration/u7/deletion.test.ts` | code-generation (U7) | Met |
| NFR3.32 | U7 | Teste de integração com uma pessoa ativa antiga, uma sem perfil de 6 dias e uma sem perfi… | Teste passou | `tests/integration/u7/functions.test.ts`, `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR4.1 | U1 | Uma verificação de segredos roda no CI e falha ao encontrar uma chave; `.gitignore` cobre… | Teste passou | `.github/workflows/ci.yml` | code-generation (U1) | Met |
| NFR4.2 | U1 | Teste de build que procura os nomes e os valores das variáveis privadas no pacote do nave… | Teste passou | `e2e/u1/privacy.spec.ts` | code-generation (U1) | Met |
| NFR4.3 | U1 | Revisão do código e teste que confirma que o papel do banco nos casos de uso é o de usuár… | Teste passou | `src/platform/db/person-transaction.ts` | code-generation (U1) | Met |
| NFR4.4 | U1 | Teste de integração que conecta com a credencial do servidor sem assumir a identidade e c… | Teste passou | `tests/integration/u1/rls.test.ts` | code-generation (U1) | Met |
| NFR4.5 | U1 | Teste de unidade do acesso a dados: sem sessão válida, nenhuma transação é aberta. Teste … | Teste passou | `src/platform/db/person-transaction.test.ts`, `tests/integration/u1/person-transaction.test.ts` | code-generation (U1) | Met |
| NFR4.6 | U3 | A verificação de segredos do CI e o teste do pacote do navegador da U1 cobrem as variávei… | Teste passou | `e2e/u1/privacy.spec.ts` | code-generation (U3) | Met |
| NFR4.7 | U7 | O teste de build da U1 (NFR4.2) procura também esses nomes; revisão do repositório sem se… | Teste passou | `src/account/domain/session-meta.test.ts` | code-generation (U7) | Met |
| NFR5.1 | U1 | Teste de unidade do `Money` nos limites (1 centavo, R$ 9.999.999,99) e da soma de 300 lan… | Teste passou | `src/shared-kernel/money.test.ts`, `tests/integration/u1/constraints.test.ts` | code-generation (U1) | Met |
| NFR5.2 | U4 | Teste de unidade com R$ 100,00 em 3x, R$ 0,02 em 2x e o valor máximo em 24x. | Teste passou | `src/shared-kernel/money.test.ts`, `tests/integration/u4/installments.test.ts` | code-generation (U4) | Met |
| NFR5.3 | U5 | Testes de unidade com 1 categoria, 3 categorias de 1/3 cada, 40 categorias e um mês sem "… | Teste passou | `src/monthly-overview/domain/category-shares.test.ts`, `src/monthly-overview/domain/csv.test.ts` | code-generation (U5) | Met |
| NFR5.4 | U6 | Testes de unidade com 6.000/4.000 e 3.200, 7.000/3.000 e 100,01, rendas iguais e 100,01, … | Teste passou | `src/shared-kernel/split-proportionally.test.ts`, `tests/integration/u6/constraints.test.ts` | code-generation (U6) | Met |
| NFR6.1 | U1 | Bancos de homologação e produção em `sa-east-1` | Os projetos Supabase ainda não foram criados | `docs/operacao/ambientes.md` | B1 (você) | Unverified |
| NFR6.2 | U1 | Funções na Vercel em `gru1` | Configurado em `vercel.json`; o projeto Vercel ainda não existe | `vercel.json` | B1 (você) | Unverified |
| NFR6.3 | U3 | Conferido no B1 e no `external-dependency-map.md`. | Teste passou | `src/organizers/infrastructure/invitation-mailer.ts` | code-generation (U3) | Met |
| NFR6.4 | U7 | Tabelas da U7 no banco de produção em São Paulo | As migrações estão prontas; o banco de produção ainda não existe | `supabase/migrations/20261204011236_u7_account.sql` | B1 (você) | Unverified |
| NFR7.1 | U1 | Revisão das entidades: nenhum outro dado pessoal em `entities.md`. | Teste passou | `src/platform/db/schema.ts` | code-generation (U1) | Met |
| NFR7.2 | U1 | Teste ponta a ponta que percorre o fluxo e confere que nenhuma URL tem email, nome ou val… | Teste passou | `e2e/u1/privacy.spec.ts` | code-generation (U1) | Met |
| NFR7.3 | U1 | Teste ponta a ponta que registra as requisições do navegador e falha com qualquer domínio… | Teste passou | `e2e/u1/privacy.spec.ts` | code-generation (U1) | Met |
| NFR7.4 | U1 | Testes de unidade das respostas de BR1.4 e BR1.7. | Teste passou | `src/app/(auth)/auth-handlers.ts` | code-generation (U1) | Met |
| NFR7.5 | U1 | Email de confirmação pelo provedor próprio, em homologação | Local passou pelo capturador; o provedor SMTP ainda não foi escolhido | `e2e/u1/minimal-path.spec.ts` | B1 (você) | Unverified |
| NFR7.6 | U2 | Teste de unidade do registrador e teste ponta a ponta que confere as URLs da tela de cate… | Teste passou | `src/app/(app)/perfil/categorias/category-handlers.test.ts`, `e2e/u2/a11y-keyboard.spec.ts` | code-generation (U2) | Met |
| NFR7.7 | U3 | Teste de integração que aceita, cancela e deixa vencer um convite e não encontra o email;… | Teste passou | `src/organizers/application/on-account-deleted.test.ts`, `src/organizers/infrastructure/invitation-mailer.test.ts` | code-generation (U3) | Met |
| NFR7.8 | U3 | Teste de integração com não membro e com membro. | Teste passou | `tests/integration/u3/functions.test.ts` | code-generation (U3) | Met |
| NFR7.9 | U3 | Teste de integração depois de sair, remover e excluir conta. | Teste passou | `tests/integration/u1/constraints.test.ts`, `tests/integration/u2/cleanup.test.ts` | code-generation (U3) | Met |
| NFR7.10 | U4 | Teste do registrador e teste ponta a ponta das URLs. | Teste passou | `src/app/(app)/ledger-handlers.test.ts`, `src/app/(app)/perfil/cartoes/card-handlers.test.ts` | code-generation (U4) | Met |
| NFR7.11 | U5 | Teste de unidade do cabeçalho e verificação de dependências que falha se o módulo importa… | Teste passou | `src/monthly-overview/dependencies.test.ts`, `src/monthly-overview/domain/csv.test.ts` | code-generation (U5) | Met |
| NFR7.12 | U5 | Teste do registrador com esses dados num erro e conferência do nome do arquivo. | Teste passou | `src/monthly-overview/domain/csv.test.ts`, `src/platform/log/logger.test.ts` | code-generation (U5) | Met |
| NFR7.13 | U6 | Teste de integração com 2 e 3 membros que percorre todas as respostas da aba Divisão e da… | Teste passou | `tests/integration/u6/server.test.ts` | code-generation (U6) | Met |
| NFR7.14 | U6 | Teste do registrador com esses dados num erro e o teste de dependências da U5 continua pa… | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u6/server.test.ts` | code-generation (U6) | Met |
| NFR7.15 | U6 | Testes de integração: salvar sem consentimento falha; retirar apaga e deixa os congelados… | Teste passou | `src/income-split/application/manage-income.test.ts`, `src/income-split/domain/income.test.ts` | code-generation (U6) | Met |
| NFR7.16 | U7 | Teste do registrador com esses dados no erro; teste de integração que confere a URL final… | Teste passou | `src/app/_server/redirect-response.ts` | code-generation (U7) | Met |
| NFR7.17 | U7 | Teste ponta a ponta de BR21.19, que confere também o provedor; teste de integração que fa… | Teste passou | `tests/integration/u7/deletion-feasibility.test.ts` | code-generation (U7) | Met |
| NFR7.18 | U7 | Teste de integração de NFR3.32 e de "Não quero criar a conta". | Teste passou | `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR7.19 | U7 | Textos públicos sem conta; a versão publicada é a revisada | Os textos abrem sem sessão (teste passou); os textos v1 são rascunhos à espera da revisão do dono do produto | `e2e/u7/a11y-keyboard.spec.ts`, `docs/operacao/liberacao.md` | você (revisão dos textos antes de produção) | Unverified |
| NFR7.20 | U7 | Revisão da política contra a configuração dos ambientes, na lista de liberação para produ… | Teste passou | `src/account/legal/privacy-policy/2026-12-v1.md` | code-generation (U7) | Met |
| NFR8.1 | U1 | A verificação do axe no Playwright não acha violação AA nas telas da U1; um teste percorr… | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u1/a11y.spec.ts`, `e2e/u1/keyboard.spec.ts` | code-generation (U1) | Met |
| NFR8.2 | U2 | O axe no Playwright não acha violação AA; um teste cria, renomeia, arquiva e restaura só … | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u2/a11y-keyboard.spec.ts` | code-generation (U2) | Met |
| NFR8.3 | U3 | O axe no Playwright não acha violação AA; um teste cria organizador, convida e sai só com… | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u3/a11y-keyboard.spec.ts` | code-generation (U3) | Met |
| NFR8.4 | U4 | O axe no Playwright não acha violação AA; um teste registra um parcelado e edita um recor… | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u4/a11y-keyboard.spec.ts` | code-generation (U4) | Met |
| NFR8.5 | U5 | O axe no Playwright não acha violação AA; um teste navega os meses e abre "Ver tabela" só… | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u5/a11y-keyboard.spec.ts` | code-generation (U5) | Met |
| NFR8.6 | U6 | O axe no Playwright não acha violação AA; um teste informa a renda e marca uma despesa co… | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u6/a11y-keyboard.spec.ts` | code-generation (U6) | Met |
| NFR8.7 | U7 | O axe no Playwright não acha violação AA; um teste cria conta com aceite, troca o tema e … | axe WCAG 2.1 AA sem violações; teclado passou | `e2e/u7/a11y-keyboard.spec.ts` | code-generation (U7) | Met |
| NFR9.1 | U1 | Teste ponta a ponta que corta a rede no envio e encontra os campos preenchidos. | Teste passou | `src/ui-kit/QuickAdd/QuickAdd.test.tsx`, `e2e/u1/failure.spec.ts` | code-generation (U1) | Met |
| NFR9.2 | U1 | Testes ponta a ponta dos estados de erro de F1, F3, F4 e F5. | Teste passou | `e2e/u1/failure.spec.ts` | code-generation (U1) | Met |
| NFR9.3 | U1 | Teste de integração que força a falha de Categories e confere que não sobrou espaço pesso… | Teste passou | `src/account/application/activate-person.test.ts`, `tests/integration/u1/server.test.ts` | code-generation (U1) | Met |
| NFR9.4 | U1 | Teste de integração que envia duas vezes o mesmo pedido e encontra um lançamento. | Teste passou | `tests/integration/u1/repositories.test.ts` | code-generation (U1) | Met |
| NFR9.5 | U1 | Mensagem clara com o banco pausado; teste manual em homologação | O erro de banco indisponível é testado; o teste manual não foi feito | `src/platform/db/person-transaction.test.ts` | homologação (B1, você) | Unverified |
| NFR9.6 | U1 | O endereço de saúde responde "ok" com o banco no ar e "indisponível" sem ele, sem expor d… | Teste passou | `tests/integration/u1/server.test.ts` | code-generation (U1) | Met |
| NFR9.7 | U2 | Teste ponta a ponta que corta a rede no envio e encontra o nome no campo. | Teste passou | `src/app/(app)/perfil/categorias/CategoriesScreen.test.tsx`, `e2e/u2/categories.spec.ts` | code-generation (U2) | Met |
| NFR9.8 | U2 | Teste de unidade com a leitura falhando e com ela demorando: o registro recebe a ordem pa… | Teste passou | `src/app/_server/quick-record-categories.test.ts` | code-generation (U2) | Met |
| NFR9.9 | U2 | Um teste de integração para a criação simultânea e testes de unidade para o desempate e p… | Teste passou | `src/categories/application/manage-categories.test.ts`, `src/categories/domain/quick-record-order.test.ts` | code-generation (U2) | Met |
| NFR9.10 | U2 | Teste de integração que força uma falha depois da limpeza e encontra as categorias intact… | Teste passou | `src/categories/application/on-organizer-deleted.test.ts`, `tests/integration/u2/cleanup.test.ts` | code-generation (U2) | Met |
| NFR9.11 | U3 | Teste de integração que força a falha de Categories e não encontra o organizador. | Teste passou | `src/organizers/application/manage-organizers.test.ts` | code-generation (U3) | Met |
| NFR9.12 | U3 | Teste de integração que força a falha de um assinante e encontra tudo intacto; publicar d… | Teste passou | `src/organizers/application/manage-organizers.test.ts`, `src/organizers/application/on-account-deleted.test.ts` | code-generation (U3) | Met |
| NFR9.13 | U3 | Teste de unidade com o provedor falhando e demorando; teste de integração em que a gravaç… | Teste passou | `src/organizers/infrastructure/invitation-mailer.test.ts` | code-generation (U3) | Met |
| NFR9.14 | U3 | Testes de integração com os pedidos em paralelo. | Teste passou | `tests/integration/u3/concurrency.test.ts`, `tests/integration/u3/migration.test.ts` | code-generation (U3) | Met |
| NFR9.15 | U3 | Teste ponta a ponta com a rede cortada no envio. | Teste passou | `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.test.tsx` | code-generation (U3) | Met |
| NFR9.16 | U4 | Testes de integração com reenvio de avulso, série e compra em 24x. | Teste passou | `tests/integration/u4/constraints.test.ts`, `tests/integration/u4/repositories.test.ts` | code-generation (U4) | Met |
| NFR9.17 | U4 | Teste de integração com dois pedidos em paralelo. | Teste passou | `tests/integration/u4/ensure-month.test.ts` | code-generation (U4) | Met |
| NFR9.18 | U4 | Teste de integração que força falha no meio e não encontra parcela solta nem série pela m… | Teste passou | `src/ledger/application/edit-transaction.test.ts`, `tests/integration/u4/atomic.test.ts` | code-generation (U4) | Met |
| NFR9.19 | U4 | Testes de unidade e de integração. | Teste passou | `src/ledger/application/undo-transaction.test.ts` | code-generation (U4) | Met |
| NFR9.20 | U4 | Teste ponta a ponta com a rede cortada. | Teste passou | `src/app/(app)/lancamentos/[id]/EditScreen.test.tsx`, `src/app/(app)/perfil/cartoes/CardsScreen.test.tsx` | code-generation (U4) | Met |
| NFR9.21 | U4 | Testes de integração publicando os eventos. | Teste passou | `src/account/application/on-account-deleted.test.ts`, `src/ledger/application/on-organizer-deleted.test.ts` | code-generation (U4) | Met |
| NFR9.22 | U5 | Teste de componente e teste ponta a ponta com a rede cortada. | Teste passou | `src/app/(app)/resumo/SummaryScreen.test.tsx`, `e2e/u5/summary.spec.ts` | code-generation (U5) | Met |
| NFR9.23 | U5 | Teste de componente com a leitura dos saldos falhando. | Teste passou | `src/app/(app)/SwitchArea.test.tsx`, `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.test.tsx` | code-generation (U5) | Met |
| NFR9.24 | U5 | Teste de integração com falha forçada no meio da leitura. | Teste passou | `src/app/(app)/perfil/ExportDataForm.test.tsx`, `src/monthly-overview/application/export-transactions.test.ts` | code-generation (U5) | Met |
| NFR9.25 | U6 | Testes de unidade com propriedades sobre rendas e totais aleatórios. | Teste passou | `src/shared-kernel/split-proportionally.test.ts` | code-generation (U6) | Met |
| NFR9.26 | U6 | Testes de integração publicando os eventos duas vezes e forçando falha no meio. | Teste passou | `src/income-split/application/on-membership-ended.test.ts`, `src/income-split/application/on-organizer-deleted.test.ts` | code-generation (U6) | Met |
| NFR9.27 | U6 | Teste ponta a ponta com a rede cortada e teste de integração com dois envios. | Teste passou | `src/income-split/application/manage-income.test.ts`, `src/ui-kit/IncomeDialog/IncomeDialog.test.tsx` | code-generation (U6) | Met |
| NFR9.28 | U6 | Teste de integração com os dois pedidos em paralelo. | Teste passou | `tests/integration/u6/freeze.test.ts` | code-generation (U6) | Met |
| NFR9.29 | U7 | Teste de integração que faz falhar, uma de cada vez, a reação de Organizers, a dos cartõe… | Teste passou | `tests/integration/u7/deletion.test.ts` | code-generation (U7) | Met |
| NFR9.30 | U7 | Teste de integração com dois pedidos simultâneos: um conclui, o outro termina sem erro té… | Teste passou | `tests/integration/u7/deletion.test.ts` | code-generation (U7) | Met |
| NFR9.31 | U7 | Teste de integração com duas ativações simultâneas e com falha injetada no aceite. | Teste passou | `src/account/application/activate-person.test.ts` | code-generation (U7) | Met |
| NFR9.32 | U7 | Testes de integração com o provedor simulado falhando: T1 com "Não foi possível entrar co… | Teste passou | `src/app/(auth)/recuperar-senha/recovery-handlers.test.ts` | code-generation (U7) | Met |
| NFR9.33 | U7 | Teste de integração: aceitar a versão mostrada depois de trocar a atual é recusado sem gr… | Teste passou | `src/account/application/accept-policy.test.ts`, `src/app/antes-de-comecar/before-you-start-handlers.test.ts` | code-generation (U7) | Met |
| NFR10.1 | U1 | Revisão: nenhum estado de pedido em memória do processo além do pedido atual. | Revisão: nenhum estado de pedido em memória do processo | `src/platform/db/client.ts` | code-generation (U1) | Met |
| NFR10.2 | U1 | Configuração do driver conferida no NFR Design; teste de carga leve com 50 registros simu… | Teste passou | `tests/integration/u1/person-transaction.test.ts` | code-generation (U1) | Met |
| NFR10.3 | U1 | Plano da consulta da lista usa o índice, conferido num teste de integração com 10.000 lan… | Teste passou | `tests/integration/u1/repositories.test.ts` | code-generation (U1) | Met |
| NFR10.4 | U1 | Nenhuma escolha da U1 depende de recurso exclusivo do plano gratuito. | Revisão: nenhuma escolha depende de recurso exclusivo do plano gratuito | `vercel.json`, `docs/operacao/ambientes.md` | code-generation (U1) | Met |
| NFR10.5 | U2 | O plano da consulta usa o índice num teste de integração com 10.000 lançamentos. | Teste passou | `tests/integration/u2/usage.test.ts` | code-generation (U2) | Met |
| NFR10.6 | U2 | Com 100 categorias num tipo, a tela de categorias e a lista "Mais" rolam sem cortar itens. | Teste passou | `src/app/(app)/perfil/categorias/CategoriesScreen.test.tsx`, `src/ui-kit/QuickAdd/QuickAdd.test.tsx` | code-generation (U2) | Met |
| NFR10.7 | U3 | O plano das consultas do seletor e do aceite usa índice num teste de integração. | Teste passou | `tests/integration/u3/repositories.test.ts` | code-generation (U3) | Met |
| NFR10.8 | U3 | Com 50 membros e 20 organizadores, a aba Membros e o seletor rolam sem cortar itens, num … | Teste passou | `src/app/(app)/membros/MembersScreen.test.tsx`, `src/ui-kit/OrganizerSwitcher/OrganizerSwitcher.test.tsx` | code-generation (U3) | Met |
| NFR10.9 | U4 | O plano das consultas de totais e de garantir o mês usa índice num teste de integração co… | Teste passou | `tests/integration/u4/constraints.test.ts`, `tests/integration/u4/repositories.test.ts` | code-generation (U4) | Met |
| NFR10.10 | U4 | Testes com uma série parada há 60 meses e outra há 120 meses, abertas 12 meses à frente; … | Teste passou | `tests/integration/u4/ensure-month.test.ts` | code-generation (U4) | Met |
| NFR10.11 | U5 | Revisão do código e o teste de plano da U4 continuam passando com 10.000 lançamentos. | Teste passou | `tests/integration/u5/overview.test.ts` | code-generation (U5) | Met |
| NFR10.12 | U5 | Teste de integração com 10 anos de história (3 janelas) e 10.000 lançamentos. | Teste passou | `src/monthly-overview/application/export-transactions.test.ts`, `src/monthly-overview/domain/month-window.test.ts` | code-generation (U5) | Met |
| NFR10.13 | U5 | Teste de integração conta as consultas com 20 organizadores. | Teste passou | `src/monthly-overview/application/monthly-overview-port.test.ts`, `tests/integration/u5/ledger-reads.test.ts` | code-generation (U5) | Met |
| NFR10.14 | U6 | Teste de plano com 10 membros, 5 anos de rendas e 10.000 lançamentos, depois de `VACUUM A… | Teste passou | `tests/integration/u6/repositories.test.ts` | code-generation (U6) | Met |
| NFR10.15 | U6 | Teste de integração conta as instruções com 10 membros e 24 meses. | Teste passou | `tests/integration/u6/freeze.test.ts` | code-generation (U6) | Met |
| NFR10.16 | U7 | Teste de integração conta as consultas ao banco numa página de quem aceitou: nenhuma a ma… | Teste passou | `src/account/domain/session-meta.ts` | code-generation (U7) | Met |
| NFR10.17 | U7 | No máximo 500 pessoas por execução; com 100 usuários previstos (NFR10), uma execução diár… | Teste passou | `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR10.18 | U7 | Índice por pessoa; com 100 pessoas e uma versão por ano, menos de 1.000 linhas em 5 anos. | Teste passou | `src/platform/db/schema.ts` | code-generation (U7) | Met |
| NFR11.1 | U1 | ≥ 80% de linhas; formatação, lint e tipos sem erro | 88,18% de linhas (4283/4857); tipos, lint e formatação OK | `npm run verify` etapa 7, `coverage/coverage-summary.json` | build-and-test | Met |
| NFR11.2 | U1 | `verify` roda as 7 etapas na ordem | As 7 etapas rodaram na ordem | saída do `npm run verify` (`test-results.md`) | build-and-test | Met |
| NFR11.3 | U1 | `verify` imprime cada etapa e para com erro na primeira falha | A primeira execução parou em "integração" com o resumo OK/FALHOU | `test-results.md`, execução 1 | build-and-test | Met |
| NFR11.4 | U1 | CI roda o `verify` em todo PR para `develop` e `main` | — | CI Pipeline, later in this plan, sets up CI to run these tests before merge | ci-pipeline | N/A |
| NFR11.5 | U2 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify` | build-and-test | Met |
| NFR11.6 | U3 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify` | build-and-test | Met |
| NFR11.7 | U4 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify` | build-and-test | Met |
| NFR11.8 | U5 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify` | build-and-test | Met |
| NFR11.9 | U6 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify` | build-and-test | Met |
| NFR11.10 | U7 | Saída do comando. | `verify` passou nas 7 etapas, piso de 80% inalterado | `npm run verify`, `e2e/u7/delete-account.spec.ts` | build-and-test | Met |
| NFR12.1 | U1 | Backup semanal fora do Supabase e restauração testada antes da abertura | `backup.sh` não foi executado contra um banco real; o modo `--export` rodou no `restore.test.ts` | `scripts/backup.sh`, `tests/integration/u7/restore.test.ts` | operação (você, B7) | Unverified |
| NFR12.2 | U7 | Backups guardam dados excluídos por no máximo 5 semanas | A regra de 34/36 dias passou no banco; o `backup.sh` não foi executado | `tests/integration/u7/jobs.test.ts`, `scripts/backup.sh` | operação (você, B7) | Unverified |
| NFR12.3 | U7 | Teste de restauração no ambiente local: com uma pessoa excluída depois do backup, ela não… | Teste passou | `src/account/application/redelete-accounts.test.ts`, `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR13.1 | U1 | Teste de unidade do registrador com um erro que carrega dados pessoais: a saída não os co… | Teste passou | `src/platform/log/logger.test.ts` | code-generation (U1) | Met |
| NFR13.2 | U1 | Teste de integração que força um erro e confere a resposta. | Teste passou | `src/platform/log/observe.test.ts`, `src/proxy.test.ts` | code-generation (U1) | Met |
| NFR13.3 | U1 | Teste de unidade do registrador e conferência das linhas em homologação. | Teste passou | `src/platform/log/logger.test.ts` | code-generation (U1) | Met |
| NFR13.4 | U1 | O endereço de saúde responde em homologação depois de cada publicação | Responde no teste local; homologação não existe | `tests/integration/u1/server.test.ts`, `deliver.yml` etapa 7 | ci-pipeline | Unverified |
| NFR13.5 | U1 | Consulta diária da taxa de falhas, testada em homologação | Consulta documentada; não executada | `docs/operacao/observabilidade.md` | homologação (B1, você) | Unverified |
| NFR13.6 | U1 | Consulta do p95 de "registrar lançamento" executada no B1 | Consulta documentada; não executada (sem homologação) | `docs/operacao/observabilidade.md` | homologação (B1, você) | Unverified |
| NFR13.7 | U2 | Teste de unidade do registrador e conferência de que a métrica traz cada ação nova. | Teste passou | `src/app/(app)/perfil/categorias/category-handlers.test.ts`, `src/platform/log/logger.test.ts` | code-generation (U2) | Met |
| NFR13.8 | U3 | Teste de unidade do registrador com esses dados no erro. | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u3/server.test.ts` | code-generation (U3) | Met |
| NFR13.9 | U3 | Teste de unidade do registrador e conferência das métricas. | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u3/server.test.ts` | code-generation (U3) | Met |
| NFR13.10 | U3 | Teste de unidade do adaptador; consulta da contagem na métrica. | Teste passou | `src/organizers/infrastructure/invitation-mailer.test.ts`, `src/organizers/application/invitations.test.ts` | code-generation (U3) | Met |
| NFR13.11 | U4 | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os cód… | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u4/server.test.ts` | code-generation (U4) | Met |
| NFR13.12 | U5 | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os cód… | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u5/server.test.ts` | code-generation (U5) | Met |
| NFR13.13 | U6 | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os cód… | Teste passou | `src/platform/log/logger.test.ts`, `tests/integration/u6/server.test.ts` | code-generation (U6) | Met |
| NFR13.14 | U6 | A consulta roda no teste de integração e devolve só um número. | Teste passou | `tests/integration/u6/server.test.ts` | code-generation (U6) | Met |
| NFR13.15 | U7 | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os cód… | Teste passou | `src/platform/log/logger.test.ts`, `src/app/(app)/perfil/account-handlers.test.ts` | code-generation (U7) | Met |
| NFR13.16 | U7 | A consulta diária ganha exclusões, p95 da exclusão e tarefas agendadas | Consulta documentada; não executada (sem homologação) | `docs/operacao/observabilidade.md` | homologação (B1, você) | Unverified |
| NFR14.1 | U1 | Teste ponta a ponta que confere as marcações do cookie, que nenhum cookie de sessão é leg… | Teste passou | `src/platform/auth/cookies.test.ts`, `e2e/u1/privacy.spec.ts` | code-generation (U1) | Met |
| NFR14.2 | U1 | Teste de integração que envia um pedido de alteração com outra origem e recebe a recusa s… | Teste passou | `src/platform/http/origin.test.ts`, `src/proxy.test.ts` | code-generation (U1) | Met |
| NFR14.3 | U2 | Teste de integração com origem diferente recebe a recusa, sem efeito no banco. | Teste passou | `src/app/(app)/perfil/categorias/category-handlers.test.ts`, `tests/integration/u2/server.test.ts` | code-generation (U2) | Met |
| NFR14.4 | U3 | Teste de integração com outra origem; teste ponta a ponta que confere as marcações do coo… | Teste passou | `tests/integration/u3/server.test.ts`, `e2e/u3/invite.spec.ts` | code-generation (U3) | Met |
| NFR14.5 | U4 | O teste de integração de outra origem percorre cada uma dessas ações. | Teste passou | `src/app/(app)/ledger-handlers.test.ts`, `src/app/(app)/perfil/cartoes/card-handlers.test.ts` | code-generation (U4) | Met |
| NFR14.6 | U5 | Teste de integração de outra origem e sem sessão. | Teste passou | `src/app/(app)/perfil/ExportDataForm.test.tsx`, `tests/integration/u5/server.test.ts` | code-generation (U5) | Met |
| NFR14.7 | U6 | Teste de integração de outra origem em cada ação. | Teste passou | `tests/integration/u6/server.test.ts` | code-generation (U6) | Met |
| NFR14.8 | U7 | Teste de integração com o relógio controlado: 29 dias continua, 30 dias e 1 hora vai à T1… | Teste passou | `tests/integration/u7/jobs.test.ts` | code-generation (U7) | Met |
| NFR14.9 | U7 | Teste de integração: depois de sair, o token de renovação antigo não renova; teste ponta … | Teste passou | `e2e/u7/session.spec.ts` | code-generation (U7) | Met |
| NFR14.10 | U7 | Teste de integração com duas sessões: só a do outro aparelho deixa de renovar. | Teste passou | `tests/integration/u7/server.test.ts` | code-generation (U7) | Met |
| NFR14.11 | U7 | Teste de integração com origem diferente: 403 sem efeito; pedido sem "EXCLUIR" ou sem ace… | Teste passou | `src/app/(app)/perfil/account-handlers.test.ts` | code-generation (U7) | Met |
| NFR14.12 | U7 | Google com PKCE no servidor; o provedor só volta para os endereços permitidos | Teste passou (PKCE no servidor); a lista de endereços do provedor é conferida pelo `auth-config.yml` | `src/app/auth/google/google.test.ts`, `scripts/check-auth-config.test.mjs` | code-generation (U7) | Met |
| NFR14.13 | U7 | Teste de integração: status e corpo idênticos, byte a byte, para email com conta, sem con… | Teste passou | `tests/integration/u7/server.test.ts` | code-generation (U7) | Met |
| NFR14.14 | U7 | Teste de integração com o retorno do Google simulado no provedor local (uma identidade Go… | Teste passou | `tests/integration/u7/server.test.ts` | code-generation (U7) | Met |
| NFR14.15 | U7 | Teste de integração com um token emitido antes de sair e antes da exclusão: registrar, ac… | Teste passou | `src/app/(app)/perfil/account-handlers.test.ts`, `src/platform/auth/identity.test.ts` | code-generation (U7) | Met |
| NFR14.16 | U7 | Emails de autenticação pelo provedor próprio, nos dois ambientes | O script de conferência passou (10/10); os ambientes ainda não existem | `scripts/check-auth-config.test.mjs` | ci-pipeline | Unverified |
