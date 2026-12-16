# Desenho de segurança — U3 ("de quem é" e confirmação)

**Entradas:**
- `security-requirements.md` de U3 (NFR2.14 a NFR2.20, NFR7.12, NFR4.3 e NFR5.3) e `tech-stack-decisions.md`;
- `functional-spec.md` e `rules.md` de U3 (BR2.3, BR2.6, BR3.6, BR6.1, BR7.4, BR7.5);
- contratos 2, 12 e 16 de `contract-summary`;
- as migrações que servem de modelo:
  - `20261203025700_u4_ledger_security.sql`: privilégios por coluna e o gatilho `app.check_purchase_card_change`, que é `security invoker`;
  - `20261203200900_u6_income_split_security.sql`: `ensure_series_month` e `write_installments`, ambas `security definer`;
  - `20261206151733_u1_income_profile.sql`: a marca `app.membership_end.m<id>`, gravada por `app.end_membership`;
  - `20261207042226_u2_income_adjustments.sql`: a guarda de `app.freeze_split_on_exit`.

A defesa continua em camadas:
1. a conferência de origem nas ações;
2. o caso de uso, que valida e devolve NOT_FOUND;
3. a RLS forçada por membro ativo nas três tabelas;
4. um gatilho que decide a situação da confirmação em toda gravação;
5. as funções restritas, que são o único caminho para gravar uma resposta.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR2.14 | `app.answer_expense_confirmation(p_kind text, p_id uuid, p_answer text, p_revision integer) returns integer` é `plpgsql`, `security definer`, `set search_path = ''`. Ela trabalha nesta ordem: (1) sem `auth.uid()`, dá 42501; (2) com `p_kind` fora de `transaction`, `series` ou `purchase`, ou `p_answer` fora de `confirm` ou `refuse`, dá 22023; (3) lê `owner_membership_id` da linha sem trava e, em seguida, trava a participação nomeada com `for share`; se a linha não existe, ou se a participação não é `active` de `auth.uid()`, dá 42501; (4) trava a linha com `for update`, depois as do grupo em ordem de `id` (ver NFR3.15 em `reliability-design.md`), e confere de novo que o dono não mudou; se a linha não está `pending`, ou se `confirmation_revision <> p_revision`, dá 40001; (5) liga a marca, aplica a resposta ao grupo (BR5.2), desliga a marca e devolve quantas linhas mudou. Ex-membro, quem lançou, outro membro e não membro caem todos em (3). | Uma só porta para a resposta. A ordem das recusas é a de BR2.3, e o 42501 não revela se o gasto existe. |
| NFR2.15 | As colunas `ownership`, `owner_membership_id`, `confirmation_status`, `confirmation_answered_at` e `confirmation_revision` não entram em nenhum `grant update` para `authenticated`. Os `grant update` de hoje (`u4_ledger_security.sql:49`, `:84` e `:144`) continuam como estão. A troca de quem é (BR1, BR4.1, BR5.4) ganha um `grant update (ownership, owner_membership_id)` nas três tabelas, porque é uma gravação comum que o gatilho confere. O teste de catálogo usa `has_column_privilege('authenticated', ..., 'UPDATE')` e espera `false` para as três colunas da confirmação nas três tabelas. | Ninguém escreve a situação à mão. Quem é o dono pode mudar por UPDATE comum, porque o gatilho decide o efeito disso. |
| NFR2.16 | **O gatilho decide sempre, a não ser num caminho restrito comprovado.** A função de gatilho de cada tabela é `security invoker`, como `check_purchase_card_change`. Ela aceita a situação que vem na linha só quando as duas condições abaixo valem ao mesmo tempo; em qualquer outro caso, recalcula a situação por BR3.1 a BR3.5:<br>(a) `current_setting('app.ledger_confirmation_write', true) = 'on'`;<br>(b) `current_user = 'postgres'`.<br>`postgres` é o papel que roda as migrações pelo `supabase db push` e é o dono de toda função de `app` (no Supabase, local e nos dois projetos). Dentro de uma função `security definer`, `current_user` é esse dono. Numa sessão comum, é `authenticated`. O teste de catálogo confere, com `pg_proc.proowner::regrole = 'postgres'`, que o dono da função de resposta, da função de saída, de `ensure_series_month` e de `write_installments` é `postgres`. O teste de integração, como `authenticated`: liga a marca com `set_config`, faz um INSERT direto com `confirmed` nomeando outra pessoa e um UPDATE de valor num gasto esperando, e confere a situação decidida pelo gatilho. | A marca sozinha pode ser forjada por qualquer sessão. O papel efetivo, não. Nomear o papel e conferir o dono no catálogo fecha a revisão R-01. |
| NFR2.17 | A função da saída é `app.refuse_pending_on_exit(p_membership_id uuid) returns integer`, `security definer`, com a guarda de `freeze_split_on_exit`:<br>- sem `auth.uid()`, dá 42501;<br>- lê a participação com `for update`; se ela não existe ou não está `ended`, dá 42501;<br>- se `ended_at <> now()` e ainda há linha `pending` ou série `member confirmed` com essa participação, dá 42501;<br>- se `ended_at <> now()` e não há nenhuma das duas, devolve 0;<br>- exige a marca `app.membership_end.m<id sem hífens>` que `app.end_membership` grava; sem ela, dá 42501.<br>Os privilégios são `revoke all ... from public, anon, service_role` e `grant execute ... to authenticated`. | É o mesmo padrão da saída que já existe: só a transação da saída consegue chamar a função com efeito. |
| NFR2.18 | As funções novas, e as duas reescritas (`ensure_series_month`, `write_installments`), seguem o padrão: `security definer`, `set search_path = ''` e nomes qualificados. As funções de gatilho são `security invoker` com `set search_path = ''` e `revoke all ... from public, anon, authenticated, service_role`, como `check_purchase_card_change`. O que o gatilho chama fica em `app`, porque `authenticated` não tem `usage` em `private` (`20261128211700_u1_security.sql:15`, `:54`):<br>- `app.decide_confirmation`: `immutable`, pura e sem leitura de tabela, com `grant execute` a `authenticated`;<br>- `app.ledger_write_context`: `security definer` e `grant execute` a `authenticated`. Ela exige participação ativa de `auth.uid()` no organizador pedido e só trava ou informa uma participação desse mesmo organizador, que a pessoa já vê pela RLS. Por isso não revela se existem participações de outros organizadores. Teste: chamá-la para um organizador do qual a pessoa não é membro dá 42501. O teste de privilégios de U1 e U2 cresce com as funções novas. | É o padrão do projeto. |
| NFR2.19 | As três leituras da porta passam pelo repositório do Ledger, com o cliente da sessão, portanto sob a RLS por membro ativo. Elas filtram assim:<br>- **pendentes:** participação nomeada `active` da pessoa (`membership.person_id = auth.uid()`);<br>- **recusados:** `author_membership_id` em participação `active` da pessoa;<br>- **`getMyShareInputs`:** organizadores em que a pessoa é ativa.<br>`ShareInputV2` não tem campo de descrição nem de autor; a lista de colunas é fechada no `select`. | A RLS impede ler fora dos organizadores da pessoa. O filtro por pessoa impede ver os itens de outro membro do mesmo organizador. |
| NFR2.20 | As ações `confirmExpense`, `refuseExpense` e `decideRefused` entram no arquivo de handlers do gasto pelo mesmo `handle(route, schema, run)`, que passa por `guarded` (`src/app/(app)/app-handlers.ts`) e confere a origem com `isSameOrigin` antes de qualquer efeito. | É o mesmo caminho das ações de hoje. |
| NFR7.12 | O registrador recebe só `route` e `outcome`. Os três códigos entram na lista fechada de rotas do registrador, para não saírem como `unknown`. | NFR7. |
| NFR4.3 | A migração roda nos dois projetos que já existem, pelo `deliver.yml`. `vercel.json` não muda. | Sem região nova. |
| NFR5.3 | Nada novo em `.env.example`. | Sem segredo novo. |

## Fluxo de confiança da resposta

```mermaid
sequenceDiagram
  participant N as Navegador (Ana)
  participant A as Ação do servidor
  participant U as Caso de uso
  participant F as answer_expense_confirmation
  participant G as Gatilho
  N->>A: POST confirmar (id, revisão vista)
  A->>A: assertSameOrigin
  A->>U: answerConfirmation(id, confirm, revisão)
  U->>F: rpc
  F->>F: 42501 / 22023 / 40001 conforme BR2.3 e a revisão
  F->>G: UPDATE com a marca ligada (current_user = postgres)
  G-->>F: aceita a situação trazida
  F->>F: desliga a marca
  F-->>U: linhas mudadas ou erro
  U-->>A: Result (CONFLICT em 40001)
  A-->>N: mensagem, sem valores
```

Em texto:
1. O navegador envia a resposta com a revisão que mostrou.
2. A ação confere a origem e chama o caso de uso, que chama a função restrita.
3. A função confere quem chama, a situação e a revisão.
4. Com a marca ligada, ela grava o grupo. O gatilho aceita a situação, porque o papel efetivo é o dono das funções.
5. A função desliga a marca e devolve o resultado. Uma revisão que não bate vira CONFLICT na tela.
