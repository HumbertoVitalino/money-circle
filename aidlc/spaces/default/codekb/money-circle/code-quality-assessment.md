# Avaliação de qualidade do código

## Testes e cobertura

| Camada | Onde | Quantidade | Ferramenta |
| --- | --- | --- | --- |
| Unidade (Node) | `src/**/*.test.ts`, ao lado do código | 126 arquivos | Vitest, projeto `unit` |
| Componentes (jsdom) | `src/**/*.test.tsx` | 36 arquivos | Vitest + Testing Library |
| Integração | `tests/integration/u1` a `u7` | cerca de 47 arquivos | Vitest, projeto `integration`, Supabase local com todas as migrações reaplicadas do zero, arquivos em série |
| Ponta a ponta | `e2e/u1` a `u7` | cerca de 33 specs | Playwright (Chromium, Pixel 7, pt-BR) contra `next build` + `next start`, emails pelo capturador local, axe |
| Homologação | `e2e/homologacao/entrega.spec.ts` | 1 spec | Playwright com a conta fixa, só no `deliver.yml` |
| Scripts | `scripts/*.test.mjs` | 2 arquivos | node:test com a Management API simulada |

- **Cobertura**: `vitest.config.ts` com provedor v8 sobre `src/**/*.{ts,tsx}`, piso de **80% de linhas** que não pode ser reduzido (exclui testes, `src/testing/**`, `src/platform/db/testing/**` e os gerados do shadcn).
- **O que a integração prova**: RLS por papel e por não membro, funções restritas e suas recusas, concorrência (aceite duplo de convite, garantir mês simultâneo), restrições, eventos encadeados, migração sobre dados existentes, exclusão de conta e restauração, sessão viva.
- **Dublês**: `src/testing/in-memory.ts` (1.495 linhas) reimplementa repositórios e funções SQL para os testes de unidade; os harnesses (`organizers-harness`, `ledger-harness`, `income-split-harness`, `activation-harness`) criam mundos com pessoas fixas (Ana, Beto, Caio, Davi).

## Lint, formatação e tipos

- ESLint 9 (`eslint.config.mjs`): `next/core-web-vitals` + `next/typescript`, `--max-warnings=0`, e a regra própria `no-restricted-imports` que impede tocar o pool fora dos dois caminhos ao banco.
- Prettier 3 (`.prettierrc`): LF, aspas duplas, largura 100; `.gitattributes` força LF em todo checkout.
- TypeScript `strict` com `noUncheckedIndexedAccess`.
- Nenhum `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, TODO, FIXME ou HACK no código escrito.

## CI/CD

- `ci.yml` (PR para `develop` e `main`): `npm ci`, auditoria de dependências de produção (alta bloqueia), Supabase local, navegador do Playwright, `npm run verify` (tipos → lint → formatação → unidade → integração → ponta a ponta → cobertura), gitleaks, conferência de que nenhuma variável privada aparece em `.next/static`, artefatos só em falha (7 dias).
- `deliver.yml` (push em `develop`/`main`, concorrência sem cancelamento): **migrar** (projeto ativo, conferência do Auth com saída de emergência auditada, `supabase db push` pelo pooler em modo sessão) → **publicar** (`vercel pull/build/deploy --environment` explícito, alias fixo em homologação) → **conferir** (`/api/saude`, `/api/saude/email`, textos legais sem sessão, retorno do Google, ponta a ponta de homologação, Lighthouse).
- `auth-config.yml`: conferência semanal da configuração do Auth de produção e de homologação.
- Modelo de PR exige: CI verde, migração compatível com o código anterior e RLS ligada e forçada em tabela nova; para `develop` → `main` com migração, backup do dia.

## Documentação

- `README.md` curto (inglês).
- `docs/operacao/` completo em português: ambientes e estado atual (seção 8), backup e restauração, liberação para produção, observabilidade (linha de log, saúde, indicadores por unidade, SLOs), segredos, volta atrás.
- Comentários de cabeçalho em praticamente todos os arquivos, com o "porquê" e o rastreio a BR/FR/NFR/ADR. As funções SQL têm comentário com a regra e os casos de recusa.
- Catálogo de eventos em AsyncAPI (`src/platform/events/catalog.asyncapi.yaml`), conferido por teste contra o registro.

## Avaliação rápida (bom / razoável / fraco)

| Critério | Nota | Evidência |
| --- | --- | --- |
| Clareza de nomes | bom | nomes de domínio consistentes (`requireActiveMembership`, `ensureMonth`, `freezeOnExit`); textos pt-BR centralizados em `messages.ts` |
| Tamanho das funções | bom | funções de domínio pequenas e puras; casos de uso em passos numerados |
| Tratamento de erros | bom | `Result` em todo o domínio, erros tipados de dados e sessão, recusas SQL com SQLSTATE, `observe` com tipo de erro e id de correlação |
| Presença de testes | bom | quatro camadas, inclusive RLS e concorrência, com piso de 80% |
| Duplicação | razoável | regras repetidas em TS e SQL (divisão proporcional, parcelas) e nos dublês em memória |
| Código morto | bom | nenhum bloco comentado ou marcador de pendência encontrado |

## Dívida técnica e sinais de risco

1. **Regras duplicadas em TypeScript e SQL**: `splitProportionally` (`src/shared-kernel/money.ts`) e `app.month_split`/`app.freeze_split_on_exit`; `installmentSchedule` (`src/ledger/domain/installment-rules.ts`) e `app.write_installments`. Há testes de equivalência, mas cada mudança de regra exige editar os dois lados e os dublês.
2. **Dublês em memória grandes**: `src/testing/in-memory.ts` reproduz o comportamento das funções SQL (inclusive o jsonb de `app.month_split`); toda mudança de schema ou função também precisa ser feita ali.
3. **Arquivos grandes de UI e repositório**: `EditScreen.tsx` (580 linhas), `QuickAdd.tsx` (562), `transaction-repository.ts` (527), `schema.ts` (730), `MembersScreen.tsx` (366), `OrganizerSwitcher.tsx` (358).
4. **Composição monolítica por transação**: `servicesFor` monta todos os repositórios e portas em cada chamada.
5. **Valores enumerados espalhados**: `split_mode` em três `check` do banco, `SplitMode`, zod, `SplitModeSection`, marca da linha e dublês.
6. **Dois conceitos de renda desconectados**: lançamentos `kind = 'income'` (saldo do BalanceCard) e `app.monthly_income` (só para a Divisão), sem ligação entre si.
7. **Arquivo não versionado**: `scripts/seed-demo.mjs` (conta demo local) está fora do `.gitignore` e ainda não foi commitado.
8. **Página Início presa a um organizador**: tudo parte de `getLastUsedOrganizer`; não existe leitura agregada da pessoa.

## Riscos para a intenção 261206-account-income-evolution

1. **Chave da RLS da renda**: hoje é o vínculo próprio ativo (`monthly_income`, `income_sharing_settings`). Renda por pessoa cabe no padrão de `card` (`person_id = auth.uid()`), mas `app.month_split` e `app.freeze_split_on_exit` precisam passar a ler a renda pela pessoa do vínculo, sem jamais devolver a renda escondida (ADR-005, BR20.12).
2. **Ordem do congelamento na saída**: `app.end_membership` zera `person_id` antes de `MembershipEnded` chegar a `app.freeze_split_on_exit`, que lê e depois apaga a renda pelo `membership_id`. Com renda da pessoa, o congelamento não acharia a pessoa e apagar a renda destruiria dado dela. A ordem (ou o dado guardado no vínculo encerrado) precisa ser redesenhada, inclusive no caminho de exclusão de conta.
3. **Migração sobre dados reais**: a U6 já está publicada em homologação, então pode haver rendas por vínculo e meses congelados lá (a varredura não leu dados de ambiente); a migração roda sozinha no merge e precisa converter sem perder os congelados, mantendo RLS ligada e forçada.
4. **Base legal do consentimento**: o texto de consentimento e a finalidade são "deste organizador"; mudar para a pessoa provavelmente exige nova versão de política/termos (`src/account/legal/`), o que manda toda conta de volta para "Antes de começar" e exige aceitar de novo com a conta de teste de homologação.
5. **Cartão compartilhado e fatura**: `card_select` deixa só o dono ler; `installment_purchase_insert` exige cartão ativo do próprio autor com o mesmo fechamento; o gatilho `app.check_purchase_card_change` só aceita o dono do cartão novo; a exclusão de conta apaga os cartões e zera `installment_purchase.card_id`. Não existe entidade de fatura, vencimento, pagamento ou repasse.
6. **"De quem é o gasto"**: novos valores exigem mudar os `check` das três tabelas, `private.split_expense_total`, as cópias em `app.ensure_series_month` e `app.write_installments`, o domínio (`resolveSplitMode`), zod, UI e dublês; a confirmação pela outra pessoa é um fluxo novo, sem precedente no código (hoje qualquer membro ativo edita qualquer lançamento).
7. **Painel geral**: `LedgerPortV1.getMonthTotalsByOrganizer` e `MonthlyOverviewPortV1.getMonthBalances` já agregam vários organizadores numa consulta com checagem de vínculo e podem servir de base; o "Pessoal" e os compartilhados somariam lançamentos de outras pessoas se o painel não filtrar pelo autor ou pela cota.
8. **Exportação e privacidade**: o CSV promete nunca levar renda (FR9.1); novos dados pessoais (patrimônio, investimentos, VR/VA) precisam de decisão explícita sobre exportação, exclusão de conta e textos legais.
