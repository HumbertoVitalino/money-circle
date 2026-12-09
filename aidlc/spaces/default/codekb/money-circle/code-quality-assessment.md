# Avaliação de qualidade do código

## Testes e cobertura

| Camada | Onde | Quantidade | Ferramenta |
| --- | --- | --- | --- |
| Unidade (Node) | `src/**/*.test.ts`, ao lado do código | 116 arquivos (recontado em 2026-12-09) | Vitest, projeto `unit` |
| Componentes (jsdom) | `src/**/*.test.tsx` | 45 arquivos (recontado em 2026-12-09) | Vitest + Testing Library |
| Integração | `tests/integration/u1` a `u7` e, da intenção 261206, `u1-income`, `u2-income`, `u3-ownership`, `u4-balance` | não recontado | Vitest, projeto `integration`, Supabase local com todas as migrações reaplicadas do zero, arquivos em série |
| Ponta a ponta | `e2e/u1` a `u7` e `u1-income`, `u2-income`, `u3-ownership`, `u4-balance` | não recontado | Playwright (Chromium, Pixel 7, pt-BR) contra `next build` + `next start`, emails pelo capturador local, axe |
| Homologação | `e2e/homologacao/entrega.spec.ts` | 1 spec | Playwright com a conta fixa, só no `deliver.yml` |
| Scripts | `scripts/*.test.mjs` | 2 arquivos | node:test com a Management API simulada |

- **Cobertura**: `vitest.config.ts` com provedor v8 sobre `src/**/*.{ts,tsx}`, piso de **80% de linhas** que não pode ser reduzido (exclui testes, `src/testing/**`, `src/platform/db/testing/**` e os gerados do shadcn).
- **O que a integração prova**: RLS por papel e por não membro, funções restritas e suas recusas, concorrência (aceite duplo de convite, garantir mês simultâneo), restrições, eventos encadeados, migração sobre dados existentes, exclusão de conta e restauração, sessão viva.
- **Testes que cobrem as áreas da intenção 261209**: `src/monthly-overview/domain/month-window.test.ts`, `src/ui-kit/MonthNav/MonthNav.test.tsx`, `src/shared-kernel/month-ref.test.ts`, `src/app/(app)/inicio/HomeScreen.test.tsx`, `src/app/(app)/resumo/SummaryScreen.test.tsx` (meses); `src/ui-kit/QuickAdd/QuickAdd.test.tsx`, `src/ui-kit/AmountField/AmountField.test.tsx`, `src/shared-kernel/amount-input.test.ts`, `src/ledger/domain/installment-rules.test.ts`, `src/ledger/domain/transaction-rules.test.ts`, `e2e/u4/installments.spec.ts` (parcelas e datas); nenhum teste confere o comportamento com teclado virtual nem as cores dos tokens além do axe.
- **Dublês**: `src/testing/in-memory.ts` (1.495 linhas na contagem anterior) reimplementa repositórios e funções SQL para os testes de unidade; os harnesses (`organizers-harness`, `ledger-harness`, `income-split-harness`, `activation-harness`) criam mundos com pessoas fixas (Ana, Beto, Caio, Davi).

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
| Código morto | razoável | nenhum bloco comentado ou marcador de pendência; mas, em 2026-12-09, `src/components/ui/button.tsx` não é importado, `nextMonth` de `month-window.ts` só é usada nos testes, `MonthlyOverviewPortV1` fica sem uso até sua remoção e o token `--income` não é usado por nenhum componente |

## Dívida técnica e sinais de risco

1. **Regras duplicadas em TypeScript e SQL**: `splitProportionally` (`src/shared-kernel/money.ts`) e `app.month_split`/`app.freeze_split_on_exit`; `installmentSchedule` (`src/ledger/domain/installment-rules.ts`) e `app.write_installments`. Há testes de equivalência, mas cada mudança de regra exige editar os dois lados e os dublês.
2. **Dublês em memória grandes**: `src/testing/in-memory.ts` reproduz o comportamento das funções SQL (inclusive o jsonb de `app.month_split`); toda mudança de schema ou função também precisa ser feita ali.
3. **Arquivos grandes de UI e repositório** (recontados em 2026-12-09): `transaction-repository.ts` (892 linhas), `EditScreen.tsx` (831), `MonthIncomeDialog.tsx` (562), `QuickAdd.tsx` (549), `PendingList.tsx` (499), `IncomeSourcesScreen.tsx` (421), `MembersScreen.tsx` (366), `OrganizerSwitcher.tsx` (361); `schema.ts` passou de 1.000 linhas.
4. **Composição monolítica por transação**: `servicesFor` monta todos os repositórios e portas em cada chamada.
5. **Valores enumerados espalhados**: resolvido pela U3 de 261206 para "de quem é" (ADR-014: `ownership-kinds.ts` é o domínio único de valores para o schema, o zod e a UI).
6. **Dois conceitos de renda desconectados**: resolvido pela U1 de 261206 (organizadores só com gastos; renda da pessoa no PersonalIncome).
7. **Arquivo não versionado**: `scripts/seed-demo.mjs` (conta demo local) continua fora do controle de versão no commit `03d7278`.
8. **Página Início presa a um organizador**: tratado pela U4 de 261206 com o Painel e o `PersonalBalancePortV1`; a Início continua presa ao último organizador usado, de propósito.
9. **Limite de mês sem dono único** (2026-12-09): sete regras de "nunca mês futuro" e o `MonthNav` (ver `dependencies.md`); `nextMonth` de `month-window.ts` não é usada pelo componente, que refaz a conta.
10. **Folhas inferiores repetidas** (2026-12-09): nove diálogos com campos copiam a mesma linha de classes de posição, com variações de altura e rolagem e sem tratamento de teclado virtual (tabela em `component-inventory.md`, UiKit).
11. **`maxDate` duplicada** (2026-12-09): a data máxima de 12 meses existe em `QuickAdd.tsx`, em `EditScreen.tsx` e no domínio (`validateOccurredOn`).
12. **Valores escuros repetidos** (2026-12-09): `tokens.css` declara o tema escuro duas vezes (preferência do aparelho e `.dark`), e `layout.tsx` repete a cor de fundo em `themeColor`; uma troca de paleta precisa manter os três iguais.

## Riscos para a intenção 261209-homologation-quick-wins

1. **Paleta e acessibilidade**: os ponta a ponta rodam o axe; trocar `--primary`, `--muted-foreground`, `--accent-foreground` ou `--destructive` sem conferir o contraste (texto normal 4,5:1) nos dois temas pode quebrar o CI. O texto da folha de convite e os modelos de email do Auth continuam verdes se não forem tratados (e os modelos são aplicados por `scripts/apply-auth-config.mjs`, um passo manual por ambiente). O `BrandLockup` e a variante `gold` usam o dourado direto; decidir se o coral substitui o dourado ou só o verde. O `themeColor` de `layout.tsx` também precisa mudar.
2. **Teclado no celular**: a causa provável (folha fixa à base da viewport de layout, `dvh` que não desconta o teclado, nenhuma reação a `visualViewport`) é hipótese até ser reproduzida num aparelho; o Playwright emula Pixel 7 sem teclado virtual, então os testes atuais não pegam o problema. Opções a pesar no desenho: `interactiveWidget: "resizes-content"` no `viewport` (vale para o Chrome do Android, não para o Safari do iOS), altura e deslocamento pela `visualViewport`, ou folha que rola até o campo focado. As folhas sem limite de altura nem rolagem (`CardDialog`, `InviteDialog`, `CategoryDialog`, criação do `OrganizerSwitcher`) precisam do mesmo tratamento; diálogos empilhados (`CardDialog` sobre `QuickAdd`, `OneOffIncomeForm` sobre `MonthIncomeDialog`) também.
3. **Meses futuros gravam dados**: abrir um mês na Início chama `ensureMonth`, e `app.ensure_series_month` escreve as ocorrências das séries até aquele mês (até 12 meses à frente). Com navegação futura, só olhar um mês passa a criar lançamentos futuros, que entram em `getTransactionMonthRange` (o limite cresce sozinho), na exportação (cujo comentário diz que meses futuros nunca entram) e nos totais. O desenho precisa decidir se o mês futuro garante as séries ou só lê, e qual é o limite quando há séries sem fim.
4. **Meses futuros em telas que os recusam**: a Divisão (`income.futureMonth`), o Painel e o saldo da pessoa (`month.invalid`) e Rendimentos recusam mês futuro de propósito. Mudar `resolveMonth` ou o `MonthNav` para todos leva `?mes=` futuro pelas abas (`OrganizerTabs`) até a Divisão, que passaria a mostrar erro; "Minha parte" no topo da Início some em mês futuro (o `computeMonthFor` recusa e o topo cai no valor nulo). Os ponta a ponta `e2e/u5/summary.spec.ts`, `e2e/u4-balance/dashboard.spec.ts`, `e2e/u2-income/adjust.spec.ts` e a conferência de homologação `e2e/homologacao/entrega.spec.ts` (L52, em Rendimentos) exigem "Próximo mês" desativado no mês atual; a conferência de homologação bloqueia a promoção para `main` se falhar.
5. **Registrar a conta futura**: o `QuickAdd` abre sempre com a data de hoje, mesmo com a Início num mês futuro; a data digitada vai até 12 meses à frente, e o mês mostrado pode passar disso por causa das parcelas (até 24 meses). O desenho decide se o mês visível vira a data padrão.
6. **Valor da parcela**: o contrato de gravação e de edição recebe o total; aceitar a parcela pode ser só conversão na tela (`total = parcela × N`, sempre exato, todas as parcelas iguais), mas as validações (`installments.tooSmall`, `amount.max` sobre o total) e a conferência de idempotência (`isSamePurchase`, pelo total) continuam no total. Trocar o número de parcelas depois de digitar a parcela muda o total; a prévia (`installmentPreview`) e o texto de erro precisam deixar claro qual dos dois valores vale. Um segundo `AmountField` exige `id` e `aria-label` próprios (hoje fixos em `amount` e "Valor em reais"), e a edição da compra (`EditScreen.tsx`) também só edita o total. A regra existe em TypeScript e em SQL (`app.write_installments`) com teste de equivalência; uma conversão só na tela não toca o SQL.

## Riscos para a intenção 261206-account-income-evolution (histórico; os itens 1, 2, 3, 6 e 7 foram endereçados pelas U1 a U4, o item 5 fica para as próximas fatias; o SQL e os itens 4 e 8 não foram revarridos nesta execução)

1. **Chave da RLS da renda**: hoje é o vínculo próprio ativo (`monthly_income`, `income_sharing_settings`). Renda por pessoa cabe no padrão de `card` (`person_id = auth.uid()`), mas `app.month_split` e `app.freeze_split_on_exit` precisam passar a ler a renda pela pessoa do vínculo, sem jamais devolver a renda escondida (ADR-005, BR20.12).
2. **Ordem do congelamento na saída**: `app.end_membership` zera `person_id` antes de `MembershipEnded` chegar a `app.freeze_split_on_exit`, que lê e depois apaga a renda pelo `membership_id`. Com renda da pessoa, o congelamento não acharia a pessoa e apagar a renda destruiria dado dela. A ordem (ou o dado guardado no vínculo encerrado) precisa ser redesenhada, inclusive no caminho de exclusão de conta.
3. **Migração sobre dados reais**: a U6 já está publicada em homologação, então pode haver rendas por vínculo e meses congelados lá (a varredura não leu dados de ambiente); a migração roda sozinha no merge e precisa converter sem perder os congelados, mantendo RLS ligada e forçada.
4. **Base legal do consentimento**: o texto de consentimento e a finalidade são "deste organizador"; mudar para a pessoa provavelmente exige nova versão de política/termos (`src/account/legal/`), o que manda toda conta de volta para "Antes de começar" e exige aceitar de novo com a conta de teste de homologação.
5. **Cartão compartilhado e fatura**: `card_select` deixa só o dono ler; `installment_purchase_insert` exige cartão ativo do próprio autor com o mesmo fechamento; o gatilho `app.check_purchase_card_change` só aceita o dono do cartão novo; a exclusão de conta apaga os cartões e zera `installment_purchase.card_id`. Não existe entidade de fatura, vencimento, pagamento ou repasse.
6. **"De quem é o gasto"**: novos valores exigem mudar os `check` das três tabelas, `private.split_expense_total`, as cópias em `app.ensure_series_month` e `app.write_installments`, o domínio (`resolveSplitMode`), zod, UI e dublês; a confirmação pela outra pessoa é um fluxo novo, sem precedente no código (hoje qualquer membro ativo edita qualquer lançamento).
7. **Painel geral**: `LedgerPortV1.getMonthTotalsByOrganizer` e `MonthlyOverviewPortV1.getMonthBalances` já agregam vários organizadores numa consulta com checagem de vínculo e podem servir de base; o "Pessoal" e os compartilhados somariam lançamentos de outras pessoas se o painel não filtrar pelo autor ou pela cota.
8. **Exportação e privacidade**: o CSV promete nunca levar renda (FR9.1); novos dados pessoais (patrimônio, investimentos, VR/VA) precisam de decisão explícita sobre exportação, exclusão de conta e textos legais.
