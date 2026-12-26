# Desenho de confiabilidade — U3 ("de quem é" e confirmação)

**Entradas:**
- `reliability-requirements.md` de U3 (NFR3.14 a NFR3.23, NFR8.7, NFR10.6 e NFR10.7);
- `rules.md` de U3 (BR1.3, BR2.4, BR3.1 a BR3.6, BR5.1 a BR5.4, BR6.1, BR8.2 e BR8.4);
- `team.md` (Deployment);
- as migrações citadas em `security-design.md`.

## O gatilho da gravação

Cada tabela tem um só gatilho `BEFORE INSERT OR UPDATE ... FOR EACH ROW`:
- `transaction_ownership_guard`;
- `recurring_series_ownership_guard`;
- `installment_purchase_ownership_guard`.

As colunas que reabrem a confirmação mudam de tabela para tabela (NFR3.23). Por isso cada tabela tem a sua função de gatilho.

**Como o gatilho alcança o que precisa.** As funções de gatilho são `security invoker`, para que `current_user` seja o papel de quem grava (NFR2.16). Numa gravação comum, esse papel é `authenticated`, que não tem `usage` no esquema `private` (`20261128211700_u1_security.sql:15` e `:54`). Por isso nada do que o gatilho chama fica em `private`:
- **`app.decide_confirmation(...)`** é `immutable`, pura e não lê tabela. Ela recebe a tupla de BR3.1 a BR3.5 e devolve a situação. Os privilégios são `revoke all ... from public, anon` e `grant execute ... to authenticated`. Chamá-la direto não dá acesso a nada, porque ela só calcula.
- **`app.ledger_write_context(p_organizer_id uuid, p_named_membership_id uuid) returns table (writer_membership_id uuid, named_active boolean)`** é `security definer`, com `set search_path = ''` e `grant execute` só para `authenticated`.
  - Ela começa exigindo que `auth.uid()` tenha participação `active` em `p_organizer_id`; sem isso, dá 42501. Portanto só responde a quem já vê os membros daquele organizador pela RLS de `app.membership`, e não serve para descobrir participações de outros organizadores.
  - Ela devolve a participação de quem grava.
  - Quando `p_named_membership_id` não é nulo, ela trava essa participação com `for share`, filtrando pelo mesmo organizador, e diz se ela está ativa.

Os passos têm ordem fixa dentro da função de gatilho (NFR3.20):

1. **Ponte (BR8.4).** No INSERT:
   - `ownership` nulo e `split_mode` preenchido (código anterior): `ownership` sai de `split_mode` (`split` para `split`, `individual` para `author`);
   - `ownership` preenchido: `split_mode` sai de `ownership` (`split` para `split`, `author` e `member` para `individual`).

   No UPDATE, a função compara NEW com OLD:
   - só `split_mode` mudou: define `ownership` e limpa `owner_membership_id` e a confirmação;
   - `ownership` mudou, com ou sem mudança de `split_mode`: vale `ownership`, que é o código de U3, e `split_mode` é recalculado a partir dele.

   No organizador Pessoal, as duas colunas ficam nulas, como `split_mode` hoje.
2. **Caminho restrito.** Com a marca ligada e `current_user = 'postgres'` (NFR2.16), a linha fica como veio, inclusive `confirmation_revision`, e a função para aqui. É assim que `ensure_series_month` e `write_installments` copiam a revisão da série ou da compra (NFR3.19), e que a resposta grava a situação sem subir a revisão.
3. **Revisão.** No INSERT, `confirmation_revision = 0`. No UPDATE, ela sobe 1 quando muda `ownership`, `owner_membership_id` ou uma coluna de NFR3.23 da tabela.
4. **Participação nomeada e quem grava (BR1.3, NFR3.17).** Com `ownership = 'member'`, a função chama `app.ledger_write_context(organizer_id, owner_named)`. `owner_named` é `owner_membership_id` quando ele mudou, quando a linha é nova ou quando houve reabertura (para BR3.5); nos outros casos, é nulo e não trava nada. Se a participação nomeada **mudou ou é nova** e não está ativa, a função recusa com 22023 (VALIDATION). Numa reabertura sem troca de pessoa, uma participação encerrada não recusa: o passo 5 decide `refused`. Com `ownership <> 'member'`, a função não chama nada.
5. **Situação.** `app.decide_confirmation` recebe a escolha velha e a nova, a situação velha, se houve reabertura, a participação de quem grava (do passo 4) e se a participação nomeada atual está ativa. Ela devolve a situação e `confirmation_answered_at` por BR3.1 a BR3.5:
   - `ownership <> 'member'`: tudo nulo;
   - grava quem é nomeado (BR3.3 b): `confirmed`;
   - confirmado da mesma pessoa nomeada, com valor ou data mudados por ela (BR3.3 a): continua `confirmed`;
   - reabertura por outra pessoa: `pending`, ou `refused` se a participação nomeada está encerrada (BR3.5);
   - sem reabertura: a situação continua a mesma (BR3.2).

`app.decide_confirmation` existe também em TypeScript, no domínio do Ledger, e as duas versões têm teste de equivalência (NFR8.7).

**Premissa registrada (revisão 1, R-05).** Só quatro funções ligam a marca: a resposta, a saída, `ensure_series_month` e `write_installments`. Nenhuma outra função de `postgres` grava as três tabelas com dados vindos do cliente sem passar pelas regras dela. O teste de catálogo procura `ledger_confirmation_write` em `pg_proc.prosrc` nos esquemas `app` e `private`, e exige que o conjunto seja exatamente essas quatro funções, todas com dono `postgres`. Uma função nova que ligue a marca faz o teste falhar até ser revista.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR3.14 | A resposta é uma só chamada de função, portanto uma transação. Ela muda:<br>- a linha respondida;<br>- a série ou compra dela;<br>- as ocorrências ou parcelas com o mesmo `recurring_series_id` ou `installment_purchase_id`, `ownership = 'member'`, o mesmo `owner_membership_id` e `confirmation_status = 'pending'`.<br>Uma ocorrência mudada "só este mês" para outra pessoa tem outro `owner_membership_id` e fica de fora. O teste força uma falha com uma linha inválida no grupo e confere que nada mudou. | É o grupo de BR5.2, todo ou nada. |
| NFR3.15 | A função trava a linha respondida com `for update` antes de conferir `pending`. A segunda resposta espera, encontra a linha já respondida e recebe 40001. O caso de uso devolve CONFLICT e a tela diz: "Este gasto já foi respondido. Atualize a página."<br>**Sem impasse (revisão 1, R-04).** A resposta ao grupo e a saída mexem nas mesmas linhas. Por isso as duas travam sempre na mesma ordem:<br>(1) a participação nomeada, com `for share` na resposta e `for update` na saída (`end_membership`);<br>(2) a série ou compra;<br>(3) as ocorrências ou parcelas, com `select ... order by id for update`, antes do `UPDATE`.<br>Se mesmo assim o banco devolver 40P01, o caso de uso traduz para CONFLICT, como o 40001. | É a trava por linha que o projeto já usa, com uma ordem fixa entre as duas funções. |
| NFR3.16 | A revisão sobe no gatilho (passo 2). A tela lê `confirmationRevision` junto com o gasto e o devolve num campo oculto. Numa revisão diferente, a função dá 40001, e a tela diz: "O gasto mudou depois que você abriu. Confira o valor e responda de novo." Num confirmado, a edição de Rafa espera a trava de Ana, ou Ana espera a de Rafa. Os dois resultados possíveis são os de NFR3.16 (b). | A resposta vale só para o que Ana viu (revisão R-03). |
| NFR3.17 | O passo 4, por `app.ledger_write_context`, trava a participação com `for share`, e `app.end_membership` trava a mesma linha com `for update`. Se a saída vem primeiro, a gravação espera e encontra `ended`, e o resultado é VALIDATION ("[nome] não está mais no organizador"). Se a gravação vem primeiro, a saída espera e então recusa o gasto novo por BR6.1. O teste de concorrência usa duas conexões com uma pausa (`pg_sleep`) entre a trava e o fim da transação. | Fecha a corrida que a revisão 2 do desenho apontou. |
| NFR3.18 | O assinante do Ledger para `MembershipEnded` roda dentro da transação de quem publica, como `src/income-split/application/on-membership-ended.ts`. Uma exceção sobe e desfaz a saída. O teste injeta uma falha no repositório. | É o mesmo comportamento do assinante do IncomeSplit. |
| NFR3.19 | `ensure_series_month` e `write_installments` ligam a marca e copiam da série ou da compra as cinco colunas (`ownership`, `owner_membership_id`, `confirmation_status`, `confirmation_answered_at`, `confirmation_revision`). Elas desligam a marca antes de devolver. **Q2:** na saída, `app.refuse_pending_on_exit` também passa a `refused` (com `confirmation_answered_at = now()`) as **séries** `member confirmed` da participação que saiu. Isso amplia BR6.1 só para a série, que é o molde das ocorrências futuras e não entra em total nenhum. As ocorrências e parcelas já escritas, que são os gastos de BR6.2, não mudam. Essas séries entram na contagem que a função devolve. A guarda de NFR2.17 trata "participação já tratada" como "nenhuma linha `pending` e nenhuma série `member confirmed` dessa participação". Repetida, a função devolve 0. Encerrada antes, com qualquer uma das duas sobrando, dá 42501. Com a série recusada, `ensure_series_month` copia `refused` para toda ocorrência gerada depois, e a série aparece na lista de recusados de quem lançou (BR7.5). A marca de BR6.3 é derivada: `refused` com participação nomeada `ended`. Não há coluna nova para ela. | Ocorrências novas nascem recusadas sem que `ensure_series_month` precise saber da saída. A decisão fica num lugar só. |
| NFR3.20 | A ordem fica dentro da função de gatilho (passos 1 a 5), e não depende dos nomes dos gatilhos. O teste grava pelo caminho do código anterior (só `split_mode`) e pelo de U3 (só `ownership`) e confere as duas colunas e a situação. | Revisão 2 do desenho. |
| NFR3.21 | O teste monta um mês com as cinco situações e confere as duas somas de NFR3.21 com inteiros (`bigint` no SQL, `Number.isSafeInteger` no TypeScript). | Dinheiro exato (regra do projeto). |
| NFR3.22 | Cada função restrita usa o par abaixo. O passo do meio está num bloco `begin ... exception when others then perform set_config(..., '', true); raise; end`, para a marca nunca ficar ligada depois de uma falha tratada.<br>`perform set_config('app.ledger_confirmation_write', 'on', true)`<br>(trabalho)<br>`perform set_config('app.ledger_confirmation_write', '', true)`<br>Fica só minha e Dividir (BR4.1, BR5.4) são UPDATE de `ownership` pelo repositório, sem marca. | Revisão R-04. Uma gravação comum depois de uma função restrita, na mesma transação, passa pelo gatilho. |
| NFR3.23 | As colunas de cada tabela ficam fixas na função de gatilho da tabela: `IS DISTINCT FROM` sobre a lista de NFR3.23. O teste muda uma coluna por vez. | Uma lista por tabela, sem consulta ao catálogo em tempo de execução. |
| NFR8.7 | `decideConfirmation` (TypeScript) e `app.decide_confirmation` (SQL) recebem a mesma tupla. O teste de equivalência percorre a tabela de casos: 3 escolhas × 3 situações × quem grava (nomeado, quem lançou, outro) × participação ativa ou encerrada × com e sem reabertura. Os dublês em memória (`src/testing/in-memory.ts`) chamam `decideConfirmation`, aplicam a revisão e copiam a situação nas séries e parcelas. | NFR8 e `team.md`. |
| NFR10.6 | Uma migração, `<timestamp>_u3_expense_ownership.sql`. Ela faz, nesta ordem:<br>(1) acrescenta as cinco colunas, aceitando nulo, nas três tabelas, com `confirmation_revision integer not null default 0`;<br>(2) converte por BR8.2 com UPDATE e os gatilhos ainda desligados: `split` vira `split`, `individual` vira `author`, e o Pessoal fica nulo;<br>(3) acrescenta os checks: domínio de `ownership` e de `confirmation_status`; `owner_membership_id` preenchido se e só se `member`; situação preenchida se e só se `member`;<br>(4) cria os índices de NFR1.31, as funções e os gatilhos;<br>(5) recria `ensure_series_month`, `write_installments` e `private.split_expense_total` com o filtro `ownership = 'split'`;<br>(6) cria os privilégios.<br>Não remove coluna, e `split_mode` continua. O teste de migração aplica tudo do zero e também sobre uma base com dados das três formas. Depois disso, grava como o código anterior (só `split_mode`) e confere a Divisão. | `team.md`: só para a frente, e funcionando com o código anterior. |
| NFR10.7 | `docs/operacao/volta-atras.md` ganha a seção de U3, com o que acontece ao voltar o código e com a regra de nunca reverter a migração. | NFR10. |

## Falhas e o que a pessoa vê

| Situação | Código | Tela |
|---|---|---|
| Responder um gasto que mudou depois de aberto | 40001 (revisão) | "O gasto mudou depois que você abriu. Confira o valor e responda de novo." |
| Responder um gasto já respondido | 40001 | "Este gasto já foi respondido. Atualize a página." |
| Responder sem ser a pessoa nomeada, ou num gasto inexistente | 42501 | NOT_FOUND: "Gasto não encontrado." |
| Nomear quem saiu no meio da gravação | 22023 | VALIDATION: "[nome] não está mais no organizador." |
| Impasse entre uma resposta e uma saída | 40P01 | CONFLICT: "Este gasto já foi respondido. Atualize a página." |
| Falha inesperada na saída | qualquer | A saída inteira é desfeita, e a mensagem de erro da saída de hoje aparece. |
