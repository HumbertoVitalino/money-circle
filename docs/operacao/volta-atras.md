# Volta atrás

Cada publicação passa por migrar, publicar e conferir (`deliver.yml`). Toda migração precisa funcionar também com o código da publicação anterior, então voltar o código é sempre possível.

| Problema                                  | Como voltar                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Publicação com defeito no código          | Volta instantânea da Vercel para a publicação anterior; depois, um pull request de correção pelo fluxo normal                        |
| Migração com defeito                      | Migrações não são desfeitas: uma migração nova corrige o problema pelo fluxo normal. A volta instantânea da Vercel continua possível |
| Dados perdidos ou corrompidos em produção | Restauração do backup mais recente (`backup.md`)                                                                                     |

## Primeira publicação de produção

Na primeira publicação de produção não há uma publicação anterior boa para onde voltar, então o Instant Rollback não se aplica. A produção abre primeiro só em `orcabeto.vercel.app`, e o domínio é apontado depois das conferências (intenção 261206, Deployment Pipeline, Q1 e Q2).

1. Se o `entrega-producao` ficou vermelho, ou uma conferência de "Logo depois do merge" (`liberacao.md`) falhou, **não aponte o domínio**.
2. Se o domínio já foi apontado, remova `orcabeto.com.br` em **Settings → Domains** do projeto na Vercel e confira que ele não abre mais o produto. O registro na Cloudflare pode ficar.
3. Corrija pelo fluxo normal: `fix/<assunto>` a partir de `develop`, merge em `develop` com o `ci` verde, `entrega-homologacao` verde, e pull request de `develop` em `main`. Uma falha de banco se corrige com uma migração nova.
4. Com o `entrega-producao` verde, refaça as conferências e aponte o domínio de novo.

Da segunda publicação de produção em diante, vale "Voltar o código (Vercel)", logo abaixo.

## Voltar o código (Vercel)

1. No painel da Vercel, abra o projeto → **Deployments**.
2. Encontre a última publicação boa do ambiente (produção ou prévia de homologação).
3. Menu **⋯** → **Instant Rollback** (produção) ou **Promote** da publicação anterior.
4. Confira `<APP_ORIGIN>/api/saude` (deve responder `{"status":"ok"}`) e entre com a sua conta.
5. Abra um pull request de correção para `develop`. Até ele chegar a `main`, não faça novos merges em `main`.

## Corrigir uma migração

1. Não edite nem apague a migração já aplicada.
2. Escreva uma migração nova em `supabase/migrations/` que corrija o problema e que funcione com o código atual e com o anterior.
3. Siga o fluxo normal: pull request para `develop`, homologação e depois `main` (com o backup do dia, caixa do modelo de pull request).

## Quando a conferência falha

- O `deliver.yml` marca a verificação `entrega-homologacao` ou `entrega-producao` como falha e o GitHub envia o email.
- Decida entre corrigir para a frente (pull request) ou voltar o código (acima).
- Se a falha for "Projeto pausado: reative no painel e rode o fluxo de novo", reative o projeto no painel do Supabase e rode o fluxo de novo (Actions → deliver → Re-run).

## Conferência do Auth divergente (U7)

O `deliver.yml` confere a configuração do Supabase Auth antes das migrações (`docs/operacao/ambientes.md`, seção 7). A falha diz só os nomes dos campos que divergem, por exemplo `Configuração do Auth diverge em: jwt_exp, uri_allow_list`.

- **Caminho normal:** corrija o campo no painel do Supabase daquele ambiente e rode o fluxo de novo (Actions → deliver → Re-run).
- **Saída de emergência:** para publicar uma correção urgente com a configuração ainda divergente, abra Actions → deliver → **Run workflow**, escolha a branch do ambiente (`develop` para homologação, `main` para produção), marque `skip_auth_config_check` e escreva o motivo. Sem motivo o fluxo falha. O motivo fica no resumo da execução.
- Use a saída de emergência só para a correção urgente. Corrija a configuração no mesmo dia e confira com Actions → auth-config → **Run workflow** (na branch `main` ele confere produção e dispara a conferência de homologação em `develop`).
- Voltar o código não exige voltar a configuração do Auth: o token de 900 s e o modelo de recuperação funcionam com o código anterior, e o provedor Google pode ficar ligado sem o botão na tela.

## Desligar as tarefas agendadas da U7 (pg_cron)

As quatro tarefas da U7 (`revoke_idle_sessions`, `cleanup_unactivated_users`, `purge_deletion_log` e `purge_recovery_link_use`) rodam no banco. Para desligá-las, escreva uma migração nova e siga o fluxo normal:

```sql
select cron.unschedule('revoke_idle_sessions');
select cron.unschedule('cleanup_unactivated_users');
select cron.unschedule('purge_deletion_log');
select cron.unschedule('purge_recovery_link_use');
```

Desligue só a tarefa com problema. Sem `purge_deletion_log` e `purge_recovery_link_use`, as linhas passam dos prazos de 35 e 2 dias; sem `revoke_idle_sessions`, os 30 dias parados continuam valendo neste aparelho pelo `session_meta`, mas as sessões ficam no banco; sem `cleanup_unactivated_users`, as pessoas sem perfil ficam além dos 7 dias. Religue com uma migração que agende de novo, com os mesmos nomes e horários da migração da U7.

## Painel administrativo (intenção 261213)

A migração `20261213120000_admin_insights.sql` só acrescenta: as tabelas `private.admin` e `private.daily_metric`, as funções do painel, a tarefa `record_daily_metrics` e o nome dela aceito em `private.job_run_log`. Ela não é revertida.

- **Voltar o código:** pela Vercel, como em "Voltar o código (Vercel)". O código anterior não usa nada da migração e funciona com ela no banco; `/cartoes` e `/investimentos` voltam a não passar pela conferência do aceite, e `/admin` deixa de existir.
- **Desligar só a tarefa diária**, se ela causar problema: uma migração nova com `select cron.unschedule('record_daily_metrics');`, pelo fluxo normal. Os dias sem gravação aparecem como "sem registro" no painel; religue com uma migração que agende de novo, com o mesmo nome e o horário `0 6 * * *`.
- **Tirar o acesso ao painel** sem mexer no código: o SQL de "Tirar o administrador" em `admin.md`.

## Migração da renda (U1)

A migração da renda do perfil (intenção 261206, U1: `20261206151733_u1_income_profile.sql`) é a exceção declarada à regra das duas entregas (`team.md`, Deployment): numa entrega só, ela apaga as entradas, as séries e as categorias de entrada, os consentimentos e as rendas por participação, e troca a estrutura (só gastos nos organizadores; fontes de renda no perfil). Por isso a volta atrás dela é diferente das outras:

- **Voltar o código não basta.** O código anterior grava entradas e rendas por participação, que o banco agora recusa. Depois dessa migração, a volta instantânea da Vercel para uma publicação anterior a ela deixa o registro de entradas e a Divisão quebrados. Corrija para a frente, por pull request.
- **Os dados apagados não voltam por migração.** Em homologação, eles estão na cópia feita antes do merge (`backup.md`, "Backup da homologação"): consulte-a num Supabase local, como lá está descrito, para ver o que havia. Em produção não há o que recuperar: ela nunca foi publicada com dados antes desta intenção.
- **Uma migração com defeito** segue a regra geral: uma migração nova corrige, pelo fluxo normal, e a conferência da homologação (Perfil > Rendimentos com o título "Como você recebe") precisa passar antes da promoção para `main`.
- **A API de dados expondo o esquema `app`** para a publicação na conferência do Auth (`ambientes.md`, seção 7): corrija a lista de esquemas expostos no painel e rode o fluxo de novo. Não use a saída de emergência para isso: o esquema exposto deixaria as fontes de renda ao alcance da API pública.

## Migração dos ajustes e avulsas (U2)

A migração das entradas do mês (intenção 261206, U2: `20261207042226_u2_income_adjustments.sql`) só acrescenta: duas tabelas novas (`app.income_source_adjustment` e `app.income_one_off`, com Row Level Security ligado e forçado), a função `app.my_month_split_targets` e um corpo novo para `app.person_month_incomes`, `app.month_split`, `app.freeze_split_on_exit` e `app.delete_my_income_on_account_deletion`, com as mesmas assinaturas. Ela segue a regra das duas entregas e não apaga nada.

- **Voltar o código pela Vercel funciona.** O código de U1 não lê as tabelas novas e continua funcionando com o banco de U2: Perfil > Rendimentos volta a mostrar só as fontes, sem a seção "Entradas do mês".
- **O banco continua com o corpo de U2.** `app.person_month_incomes` continua usando os ajustes, então um ajuste já gravado continua valendo na Divisão daquele mês, sem aparecer na tela de U1 (R-01 da revisão da infraestrutura de U2). Isso é aceito durante a volta atrás: as entradas avulsas nunca entram na Divisão, e o ajuste volta a aparecer quando o código de U2 é publicado de novo. Se for preciso tirar o efeito dos ajustes antes disso, corrija com uma migração nova, pelo fluxo normal (uma migração aplicada nunca é editada nem apagada).
- **Um mês congelado não muda** com a volta atrás: o congelamento guarda as proporções e as cotas daquele momento.
- **A exclusão de conta** continua apagando os ajustes e as entradas avulsas da pessoa, pela função do banco, mesmo com o código de U1 publicado.
- **Uma migração com defeito** segue a regra geral: uma migração nova corrige, e a conferência da homologação (a seção "Entradas do mês" em Perfil > Rendimentos) precisa passar antes da promoção para `main`.

## De quem é e confirmação (U3)

A migração de "de quem é" (intenção 261206, U3: `20261207125423_u3_expense_ownership.sql`) só acrescenta: as colunas de "de quem é" e da confirmação em `app.transaction`, `app.recurring_series` e `app.installment_purchase`, com os checks e os índices parciais; as funções `app.decide_confirmation`, `app.answer_expense_confirmation` e `app.refuse_pending_on_exit`; os gatilhos que decidem a confirmação e mantêm `split_mode` em sintonia com `ownership` (a ponte); e a Divisão contando só os gastos "Dividida". Ela não remove coluna nem função e segue a regra das duas entregas.

- **Voltar o código pela Vercel funciona, pela ponte.** Enquanto `split_mode` existir, os gatilhos o mantêm igual a `ownership`: "Dividida" aparece como Dividida, e "Só minha" e "Só de [nome]" aparecem como Individual para o código anterior. Um gasto gravado pelo código anterior só com `split_mode` ganha o `ownership` correspondente, e a Divisão continua certa.
- **Os gastos Só de [nome] perdem o nome na tela.** O código anterior não conhece a pessoa nomeada nem a confirmação: ele mostra esses gastos como Individual, sem "aguardando confirmação" nem "recusado", e não oferece Confirmar, Recusar nem a decisão sobre um recusado. As respostas ficam guardadas no banco e voltam a aparecer quando o código de U3 é publicado de novo.
- **Uma edição do modo pelo código anterior apaga a pessoa nomeada.** Quando o código anterior muda "Dividida / Individual" de um gasto, a ponte grava `ownership` a partir de `split_mode` e limpa a pessoa nomeada e a confirmação. Por isso a volta atrás deve ser curta: quanto mais tempo o código anterior fica publicado, mais gastos Só de [nome] podem virar Só minha sem ninguém perceber.
- **A migração nunca é revertida.** Nada de apagar as colunas, as funções ou os gatilhos à mão: sem a ponte, o código anterior volta a gravar só `split_mode`, e a Divisão, que agora lê `ownership`, deixaria de contar esses gastos. Uma correção vem por uma migração nova, pelo fluxo normal (uma migração aplicada nunca é editada nem apagada).
- **A saída de um organizador não recusa nada com o código anterior.** A recusa dos gastos que esperavam a pessoa que saiu é chamada pelo código de U3, na mesma transação da saída. Com o código anterior publicado, esses gastos continuam esperando uma pessoa que já saiu (e aparecem como Individual). Depois de publicar o código de U3 de novo, eles são recusados por uma migração nova de correção. Ela não chama `app.refuse_pending_on_exit`, porque essa função só atende a saída na própria transação da saída (exige a pessoa que chama e a marca da saída, e recusa uma participação encerrada antes). A migração roda como `postgres` (pelo `supabase db push` da entrega) e, na mesma transação, liga a marca com `select set_config('app.ledger_confirmation_write', 'on', true);`, grava direto `confirmation_status = 'refused'` e `confirmation_answered_at = now()` nos gastos (`app.transaction`), nas compras parceladas (`app.installment_purchase`) com `confirmation_status = 'pending'` e nas séries (`app.recurring_series`) com `confirmation_status in ('pending', 'confirmed')` cuja participação nomeada (`owner_membership_id`) está com `status = 'ended'`, e desliga a marca no fim com `select set_config('app.ledger_confirmation_write', '', true);`. Com a marca ligada e o papel `postgres`, os gatilhos aceitam a gravação sem recalcular a confirmação. Antes da promoção para `main`, confira em homologação que nenhum gasto continua `pending` com participação encerrada.
- **Uma migração com defeito** segue a regra geral: uma migração nova corrige, e a conferência da homologação (registrar um gasto Só de [nome] e vê-lo esperando a confirmação) precisa passar antes da promoção para `main`.

## Saldo e painel (U4)

As migrações do saldo pessoal (intenção 261206, U4: `20261207183808_u4_personal_balance.sql`, `20261207234217_u4_balance_summary.sql`, `20261208092800_u4_balance_dirty_log.sql` e `20261208220000_u4_balance_summary_save_scope.sql`) acrescentam: as tabelas `app.starting_wealth` (o patrimônio informado), `app.membership_exit` (as saídas de organizador), `app.balance_month_summary`, `app.balance_month_organizer` e `app.balance_dirty_log` (o resumo guardado por mês e as marcas de "recalcular a partir deste mês", ADR-012), todas com Row Level Security ligado e forçado; a coluna `welcome_deferred_at` em `app.user_profile` ("Fazer depois" das boas-vindas); as funções novas do saldo; e corpos novos, com as mesmas assinaturas e privilégios, para `app.end_membership`, `app.freeze_split_on_exit` (o congelamento não marca o resumo; a saída já marcou) e `app.withdraw_income_consent` (marca o resumo antes de congelar). A terceira apaga só o que a segunda criou e nenhuma publicação usou: a tabela `app.balance_dirty`, trocada por `app.balance_dirty_log`, e a versão antiga de `app.save_my_balance_summary`. A quarta só troca o corpo de `app.save_my_balance_summary`, com a mesma assinatura e os mesmos privilégios: uma marca que a leitura não viu só recusa a gravação quando alcança um dos meses gravados (as quatro vão juntas na mesma entrega). Elas não apagam nada de antes de U4 e seguem a regra das duas entregas (NFR10.9).

- **Voltar o código pela Vercel funciona, sem perda.** O código anterior não lê as tabelas, a coluna nem as funções novas: elas ficam sem uso. A pessoa volta a cair em `/inicio` ao entrar, sem o painel nem as boas-vindas, e o início volta a mostrar o saldo de cada organizador como antes. O patrimônio informado, o "Fazer depois" e as saídas registradas continuam guardados e voltam a aparecer quando o código de U4 é publicado de novo. Nenhuma migração de correção é necessária.
- **O resumo guardado não fica errado durante a volta atrás.** Os gatilhos que marcam o resumo como desatualizado são do banco, não do código: um gasto, uma fonte de renda ou uma saída gravados pelo código anterior continuam marcando os meses afetados, e o código de U4, quando volta, recalcula esses meses antes de mostrar.
- **Uma saída de organizador com o código anterior** também é registrada em `app.membership_exit`, porque é o corpo novo de `app.end_membership` que grava a saída e congela os meses prontos, qualquer que seja o código publicado.
- **A migração nunca é revertida.** Nada de apagar as tabelas, a coluna, as funções ou os gatilhos à mão. Uma correção vem por uma migração nova, pelo fluxo normal (uma migração aplicada nunca é editada nem apagada), e a conferência da homologação (o bloco de saldo no `/painel` depois de entrar, e o Lighthouse do painel com a conta semeada) precisa passar antes da promoção para `main`.
- **A semente da conta de teste** (`scripts/seed-dashboard-reference.mjs`, trabalho `semear` do `deliver.yml`) só roda em homologação. Se ela falhar, `entrega-homologacao` fica vermelha e o `conferir` não roda; corrija e rode o fluxo de novo (ela é idempotente: só completa o que falta). Ela nunca roda em produção.

### Apagar o resumo guardado de uma pessoa

O resumo por mês é só uma cópia do cálculo, para o painel ficar rápido: apagá-lo não perde nenhum dado, e a próxima abertura do painel calcula tudo de novo, desde o início do patrimônio, e grava o resumo outra vez. Faça isso quando o saldo de alguém parecer errado (um defeito numa migração de correção, por exemplo) ou quando `balance.summary_save_failed` aparecer todo dia para a mesma pessoa (`observabilidade.md`).

Rode como o dono do banco (editor SQL do Supabase ou CLI, pooler em modo de sessão), numa transação só, trocando o identificador da pessoa (`app.user_profile.person_id`; ache-o pelo email com `select person_id from app.user_profile where lower(email) = lower('<email>')`):

```sql
begin;
-- As linhas por organizador saem junto, pela chave com cascata.
delete from app.balance_month_summary where person_id = '<person_id>';
-- Uma marca "desde o início": uma gravação que já estava em andamento com o resumo antigo
-- passa a ser recusada, e o próximo cálculo começa do início do patrimônio.
insert into app.balance_dirty_log (person_id, from_month) values ('<person_id>', null);
commit;
```

As marcas (`app.balance_dirty_log`) só são acrescentadas: nunca atualize nem apague uma marca à mão para "consertar" o resumo, porque é ela que impede gravar um resumo calculado antes de uma mudança. Elas saem sozinhas quando o painel da pessoa grava o resumo de novo.

Para recalcular todo mundo (depois de corrigir uma regra do cálculo, por exemplo), rode o mesmo sem o filtro de pessoa: `delete from app.balance_month_summary;` e `insert into app.balance_dirty_log (person_id, from_month) select person_id, null from app.user_profile;`. A primeira abertura do painel de cada pessoa depois disso é mais lenta (o cálculo de todos os meses), e as seguintes voltam ao normal. O patrimônio informado (`app.starting_wealth`) nunca é apagado para isso.

## Cartões compartilhados (U5)

A migração dos cartões compartilhados (intenção 261206, U5: `20261209091739_u5_shared_cards.sql`) acrescenta as tabelas `app.card_share` (convites e compartilhamentos), `app.invoice_payment` (pagamentos da fatura) e `app.invoice_transfer` (repasses da convidada ao dono), todas com Row Level Security ligado e forçado; as colunas de cartão de `app.transaction` e das compras parceladas; a coluna `app.transaction.counting_month` (o mês em que um lançamento conta: o mês da fatura, numa compra no cartão, ou o mês da data), preenchida pela própria migração; as funções novas do convite, da resposta, do fim, da fatura, do pagamento e do repasse; corpos novos, com as mesmas assinaturas e privilégios, para as funções de soma e de exclusão de conta; e os gatilhos do cartão. Ela não apaga nem renomeia nada, e nenhuma coluna existente muda de valor (NFR10.10).

| Mudança                                  | Como voltar                                                                                                                                                                                                              | Depois                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Código de U5 (Vercel)                    | Produção: Instant Rollback, como em "Voltar o código (Vercel)". Homologação: apontar o endereço fixo para a publicação anterior, como o `deliver.yml` faz ao publicar (abaixo). Nos dois, conferir `/api/saude` e entrar | Rodar o passo SQL dos resumos (abaixo). Abrir o pull request de correção para `develop`  |
| Migração de U5                           | Não é revertida. Nada de apagar tabelas, colunas, funções, políticas ou gatilhos à mão: o código anterior depende do gatilho do cartão para preencher `counting_month`                                                   | Uma migração nova corrige, compatível com o código atual e o anterior, pelo fluxo normal |
| Semente do cartão                        | Nada a desfazer: os dados ficam na conta de teste de homologação, e a semente é idempotente                                                                                                                              | Se falhar, corrigir e rodar o fluxo de novo (Actions → deliver → Re-run)                 |
| Lighthouse da fatura e etapa do `verify` | São código: voltam por pull request, como qualquer mudança. A saída de emergência do `deliver.yml` só pula a conferência do Auth, não a do Lighthouse                                                                    | —                                                                                        |
| Registrador e documentos                 | Vão e voltam com o código                                                                                                                                                                                                | —                                                                                        |

**O que muda para as pessoas enquanto o código anterior está no ar:**

- as compras à vista no cartão aparecem nas listas do mês da data, sem o cartão, enquanto as somas do banco (Divisão e saldo) as contam no mês da fatura;
- a convidada não vê os cartões compartilhados nem as faturas; os dados ficam guardados e voltam a aparecer com U5;
- uma saída de organizador não encerra os compartilhamentos;
- quem é ou foi convidada em algum `card_share`, ou lançou um repasse, não consegue excluir a conta: a exclusão falha inteira (nada é apagado pela metade) e volta a funcionar quando U5 é publicada de novo.

Por isso a volta atrás deve ser curta.

**Voltar o código em homologação.** O endereço fixo de homologação é um alias que o `deliver.yml` aponta para cada publicação nova. Para voltar, aponte-o de novo para a publicação anterior (o endereço `https://…vercel.app` dela está em Deployments na Vercel ou no registro do passo "publicar" do `deliver.yml`), com o token da Vercel na sua máquina:

```sh
npx --yes vercel@68.0.0 alias set <endereço da publicação anterior> orcabeto-homologacao.vercel.app --token="$VERCEL_TOKEN"
curl -fsS https://orcabeto-homologacao.vercel.app/api/saude
```

A saúde deve responder `{"status":"ok"}`; depois entre com a conta de teste. Em produção, a volta é o Instant Rollback, seguido da mesma conferência no domínio de produção.

**Passo SQL dos resumos (NFR10.11).** Rode como o dono do banco, numa transação só, logo depois de voltar o código e de novo logo depois de publicar U5 outra vez. É o procedimento "Apagar o resumo guardado de uma pessoa", acima, para as pessoas de organizadores com alguma compra cujo mês da fatura difere do mês da data:

```sql
begin;
create temp table u5_people on commit drop as
  select distinct x.person_id from app.transaction t
  join (select organizer_id, person_id from app.membership where person_id is not null
        union select organizer_id, person_id from app.membership_exit) x
    on x.organizer_id = t.organizer_id
  where t.counting_month <> date_trunc('month', t.occurred_on)::date;
delete from app.balance_month_summary s using u5_people p where s.person_id = p.person_id;
insert into app.balance_dirty_log (person_id, from_month) select person_id, null from u5_people;
commit;
```

Nada se perde: a próxima abertura do painel de cada uma calcula tudo de novo e grava o resumo.

**Compartilhamentos depois de publicar U5 de novo.** Rode, como o dono do banco e só em leitura, a conferência dos compartilhamentos (a mesma de `observabilidade.md`, "Cartões, fatura, pagamento e repasse"):

```sql
select s.status, count(*) as compartilhamentos
from app.card_share s
where s.status in ('invited', 'active')
  and not exists (
    select 1
    from app.membership a
    join app.membership b on b.organizer_id = a.organizer_id
    join app.organizer o on o.id = a.organizer_id
    where o.kind = 'shared'
      and a.person_id = s.owner_person_id and a.status = 'active'
      and b.person_id = s.guest_person_id and b.status = 'active')
group by s.status;
```

Se ela achar algum, a correção é uma migração nova em `supabase/migrations/` (nunca um SQL rodado à mão), que roda como `postgres` pelo `supabase db push` e segue o fluxo normal. Ela faz o mesmo que o fim automático:

```sql
-- Ends the card shares whose two people no longer share an active shared organizer, as
-- app.cards_on_membership_ended does (left behind by a rollback of the code of U5).
with orphan as (
  select s.id, s.status
  from app.card_share s
  where s.status in ('invited', 'active')
    and not exists (
      select 1
      from app.membership a
      join app.membership b on b.organizer_id = a.organizer_id
      join app.organizer o on o.id = a.organizer_id
      where o.kind = 'shared'
        and a.person_id = s.owner_person_id and a.status = 'active'
        and b.person_id = s.guest_person_id and b.status = 'active')
)
update app.card_share s
set status = case when o.status = 'active' then 'ended' else 'cancelled' end,
    end_reason = case when o.status = 'active' then 'no-shared-organizer' end,
    ended_at = case when o.status = 'active' then now() end
from orphan o
where s.id = o.id;
```

A conferência precisa dar zero em homologação antes da promoção para `main`.

## Caixinhas (U6)

A migração das caixinhas (intenção 261206, U6: `20261210114600_u6_savings.sql`) só acrescenta: as tabelas `app.savings_box` (as caixinhas) e `app.savings_movement` (as aplicações e os resgates), com Row Level Security ligado e forçado; o gatilho `app.savings_box_limit_guard` (no máximo 100 caixinhas por pessoa); e as funções `app.savings_invest`, `app.savings_redeem`, `app.delete_savings_movement` e `app.delete_my_savings_on_account_deletion`. Ela não apaga, não renomeia e não muda nada que já existia (NFR10.12).

| Mudança                  | Como voltar                                                                                                                                                                                                      | Depois                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Código de U6 (Vercel)    | Produção: Instant Rollback, como em "Voltar o código (Vercel)". Homologação: apontar o endereço fixo para a publicação anterior, como em "Cartões compartilhados (U5)". Nos dois, conferir `/api/saude` e entrar | Rodar o passo SQL dos resumos (abaixo). Abrir o pull request de correção para `develop`  |
| Migração de U6           | Não é revertida. Nada de apagar tabelas, funções, políticas ou gatilhos à mão                                                                                                                                    | Uma migração nova corrige, compatível com o código atual e o anterior, pelo fluxo normal |
| Semente das caixinhas    | Nada a desfazer: as duas caixinhas de referência ficam na conta de teste de homologação, e a semente é idempotente (chaves fixas `seed-u6-1` e `seed-u6-2`)                                                      | Se falhar, corrigir e rodar o fluxo de novo (Actions → deliver → Re-run)                 |
| Registrador e documentos | Vão e voltam com o código                                                                                                                                                                                        | —                                                                                        |

**O que muda para as pessoas enquanto o código anterior está no ar:**

- a tela Investimentos e o bloco do painel somem; as caixinhas e os movimentos ficam guardados e voltam a aparecer com U6;
- o saldo dos meses calculados pelo código anterior não conta as aplicações nem os resgates (os dois voltam a ser zero), enquanto os meses do resumo guardado por U6 ainda os contam: por isso o passo SQL dos resumos;
- quem tem alguma caixinha não consegue excluir a conta: a exclusão falha inteira (nada é apagado pela metade), porque a caixinha aponta para o perfil sem cascata e o código anterior não roda `app.delete_my_savings_on_account_deletion`. Ela volta a funcionar quando U6 é publicada de novo.

Por isso a volta atrás deve ser curta.

**Passo SQL dos resumos.** Rode como o dono do banco, numa transação só, logo depois de voltar o código e de novo logo depois de publicar U6 outra vez. É o procedimento "Apagar o resumo guardado de uma pessoa", acima, para as pessoas que têm algum movimento:

```sql
begin;
create temp table u6_people on commit drop as
  select distinct person_id from app.savings_movement;
delete from app.balance_month_summary s using u6_people p where s.person_id = p.person_id;
insert into app.balance_dirty_log (person_id, from_month) select person_id, null from u6_people;
commit;
```

Nada se perde: a próxima abertura do painel de cada uma calcula tudo de novo e grava o resumo.

**Excluir uma conta enquanto o código anterior está no ar.** Se a pessoa pedir a exclusão nesse intervalo e ela não puder esperar a nova publicação, apague à mão, como o dono do banco, numa transação só e antes de excluir a conta, as linhas de caixinha dela, como a seção de U5 faz com os cartões. Ache o identificador pelo email, como em "Apagar o resumo guardado de uma pessoa":

```sql
begin;
delete from app.savings_movement where person_id = '<person_id>';
delete from app.savings_box where person_id = '<person_id>';
commit;
```

Depois disso a exclusão de conta pelo produto funciona. Nenhuma marca de saldo é gravada, como na exclusão pelo código de U6 (NFR3.47).

## Intenção 261206, U7: VR/VA

A migração dos benefícios (intenção 261206, U7: `20261211023306_u7_benefits.sql`) acrescenta: as tabelas `app.benefit` (o VR e o VA de cada pessoa) e `app.benefit_recharge` (as recargas), com Row Level Security ligado e forçado; a coluna `paid_with_benefit_id` ("Pago com") em `app.transaction` e em `app.recurring_series`, com a referência "vazio ao apagar" e os índices parciais; os gatilhos `benefit_recharge_guard` e `zz_paid_with_benefit_guard` (a conferência do "Pago com", BR2.1); e as funções `app.my_benefit_balances`, `app.my_benefit_usage`, `app.archive_benefit`, `app.restore_benefit` e `app.delete_my_benefits_on_account_deletion`. Ela também troca o corpo, com a mesma assinatura e os mesmos privilégios, de `app.ensure_series_month` (a série paga com o benefício gera os lançamentos com a marca), de `app.my_share_inputs` (o gasto pago com o benefício fica fora da Divisão) e de `private.balance_on_transaction` (a mudança do "Pago com" marca o resumo do saldo). Ela não apaga nem renomeia nada que já existia. O catálogo dos textos legais ganha a política `2026-12-v2`, em vigor desde 2026-12-10.

| Mudança                  | Como voltar                                                                                                                                                                                                      | Depois                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Código de U7 (Vercel)    | Produção: Instant Rollback, como em "Voltar o código (Vercel)". Homologação: apontar o endereço fixo para a publicação anterior, como em "Cartões compartilhados (U5)". Nos dois, conferir `/api/saude` e entrar | Rodar o passo SQL dos resumos e o passo SQL dos aceites (abaixo). Abrir o pull request de correção para `develop` |
| Migração de U7           | Não é revertida. Nada de apagar tabelas, colunas, funções, políticas ou gatilhos à mão                                                                                                                           | Uma migração nova corrige, compatível com o código atual e o anterior, pelo fluxo normal                          |
| Semente de U7            | Nada a desfazer: o aceite das versões atuais, o "VR (referência)" e a recarga de chave fixa `seed-reference-vr-recharge` ficam na conta de teste de homologação, e a semente é idempotente                       | Se falhar, corrigir e rodar o fluxo de novo (Actions → deliver → Re-run)                                          |
| Registrador e documentos | Vão e voltam com o código                                                                                                                                                                                        | —                                                                                                                 |

**O efeito nas contas enquanto o código anterior está no ar:**

- a tela VR/VA, o bloco do painel e o campo "Pago com" somem; os benefícios, as recargas e as marcas dos gastos ficam guardados e voltam a aparecer com U7;
- os gastos já marcados continuam fora da Divisão, porque é o banco que os tira (`app.my_share_inputs`), mas o código anterior volta a contá-los no saldo do mês de quem os lançou, enquanto os meses do resumo guardado por U7 ainda contam zero: por isso o passo SQL dos resumos;
- uma série paga com o benefício continua gerando os lançamentos do mês com a marca, porque a geração é do banco (`app.ensure_series_month`);
- editar com o código anterior um gasto marcado funciona para valor, data, descrição e categoria; mudar o "De quem é" para Dividida ou "Só de" é recusado pelo banco (`benefit.notUsable`) e aparece como erro inesperado;
- quem tem algum benefício não consegue excluir a conta: a exclusão falha inteira (nada é apagado pela metade), porque o benefício aponta para o perfil sem cascata e o código anterior não roda `app.delete_my_benefits_on_account_deletion`. Ela volta a funcionar quando U7 é publicada de novo;
- quem já aceitou a política `2026-12-v2` e também tinha aceitado a `2026-12-v1` fica preso em "Antes de começar": o código anterior pede a `2026-12-v1`, o aceite dela já existe e não é gravado de novo, e o último aceite continua sendo o da `2026-12-v2`. Por isso o passo SQL dos aceites.

Por isso a volta atrás deve ser curta.

**Consulta das pessoas com gastos marcados.** Rode como o dono do banco, só em leitura, para saber quem a volta atrás afeta:

```sql
select distinct m.person_id
from app.transaction t
join app.membership m on m.id = t.author_membership_id
where t.paid_with_benefit_id is not null;
```

**Passo SQL dos resumos.** Rode como o dono do banco, numa transação só, logo depois de voltar o código e de novo logo depois de publicar U7 outra vez. É o procedimento "Apagar o resumo guardado de uma pessoa", acima, para as pessoas da consulta:

```sql
begin;
create temp table u7_people on commit drop as
  select distinct m.person_id
  from app.transaction t
  join app.membership m on m.id = t.author_membership_id
  where t.paid_with_benefit_id is not null and m.person_id is not null;
delete from app.balance_month_summary s using u7_people p where s.person_id = p.person_id;
insert into app.balance_dirty_log (person_id, from_month) select person_id, null from u7_people;
commit;
```

Nada se perde: a próxima abertura do painel de cada uma calcula tudo de novo e grava o resumo.

**Passo SQL dos aceites.** Rode como o dono do banco, numa transação só, logo depois de voltar o código. Ele guarda uma cópia dos aceites da `2026-12-v2` numa tabela fora do alcance do produto, como registro, e os tira de `app.policy_acceptance`, para o último aceite voltar a ser o da `2026-12-v1`. Quando U7 for publicada de novo, essas pessoas aceitam a `2026-12-v2` outra vez, em "Antes de começar":

```sql
begin;
create table if not exists private.policy_acceptance_u7_rollback
  (like app.policy_acceptance including all);
insert into private.policy_acceptance_u7_rollback
  select * from app.policy_acceptance where policy_version = '2026-12-v2'
  on conflict do nothing;
delete from app.policy_acceptance a
where a.policy_version = '2026-12-v2'
  and exists (select 1 from app.policy_acceptance v1
              where v1.person_id = a.person_id and v1.policy_version = '2026-12-v1');
commit;
```

Quem só aceitou a `2026-12-v2` (contas criadas depois de U7) não fica preso: o código anterior pede a `2026-12-v1`, que é gravada como um aceite novo. As pessoas da sessão aberta só são lidas de novo quando o cookie de sessão expira ou elas entram outra vez.

**Excluir uma conta enquanto o código anterior está no ar.** Se a pessoa pedir a exclusão nesse intervalo e ela não puder esperar a nova publicação, apague à mão, como o dono do banco, numa transação só e antes de excluir a conta, as recargas e os benefícios dela, como a seção de U6 faz com as caixinhas. O banco solta sozinho o vínculo dos gastos e das séries com o benefício (a referência é "vazio ao apagar"), e eles continuam Só minha de quem os lançou (BR4.3). Ache o identificador pelo email, como em "Apagar o resumo guardado de uma pessoa":

```sql
begin;
delete from app.benefit_recharge where person_id = '<person_id>';
delete from app.benefit where person_id = '<person_id>';
commit;
```

Depois disso a exclusão de conta pelo produto funciona. Os gastos que perderam a marca não mudam o saldo de mais ninguém: um gasto Só minha conta só para quem o lançou, e é a conta dela que está sendo excluída.

## Exclusão de conta

A exclusão de conta não tem volta por desenho. Uma restauração de backup é sempre seguida de `ops:redelete` (`backup.md`), para não trazer de volta quem se excluiu.
