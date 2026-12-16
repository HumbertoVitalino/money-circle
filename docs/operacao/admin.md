# Painel administrativo

O painel administrativo fica em `/admin` e mostra só números agregados: quantas pessoas chegam, quantas ficam e quantas usam o Orçabeto de verdade. Ele não mostra nenhum nome, email, identificador, organizador, lançamento ou valor em reais (intenção 261213-pre-release-admin, FR3.3).

- Nenhuma tela do app tem link para `/admin`; o `robots.txt` de produção bloqueia o endereço.
- O painel exige sessão e o aceite em vigor, como as outras telas. Sem sessão, o endereço leva a "Entrar".
- Com sessão, só abre para quem está em `private.admin`. Para qualquer outra pessoa, `/admin` responde "página não encontrada" (404), igual a um endereço que não existe.
- Os números saem do banco só pelas funções restritas `app.admin_overview` e `app.admin_series`, que conferem no próprio banco se quem chama está em `private.admin`.

## Cadastrar o administrador

Não existe tela para isso. O cadastro é feito à mão, pelo dono do banco, em cada ambiente (local, homologação e produção), no editor SQL do Supabase ou pela CLI. O comando acha a pessoa pelo email da conta e grava só o identificador e a data: o email não fica na tabela.

A conta precisa já ter entrado no Orçabeto e aceitado os textos, porque só assim ela tem perfil (`app.user_profile`).

```sql
-- Cadastrar. Troque o email pelo da conta; deve responder "INSERT 0 1".
insert into private.admin (person_id)
select p.person_id
from app.user_profile p
where p.email = lower('seu-email@exemplo.com')
on conflict (person_id) do nothing;
```

Se responder `INSERT 0 0`, ou a conta não tem perfil (ainda não entrou e aceitou os textos), ou ela já é administradora.

```sql
-- Conferir quantas pessoas são administradoras (sem mostrar quem).
select count(*)::int as administradores from private.admin;
```

## Tirar o administrador

```sql
-- Tirar. Troque o email pelo da conta; deve responder "DELETE 1".
delete from private.admin a
using app.user_profile p
where p.person_id = a.person_id
  and p.email = lower('seu-email@exemplo.com');
```

A exclusão de conta também tira a pessoa de `private.admin`, sozinha (FR2.3).

## O que o painel mostra

Os totais são calculados na hora em que o painel abre ("Números calculados agora"). Ontem é o dia anterior no fuso de Brasília.

### Funil

Total desde o início e o número de ontem.

| Número                               | De onde vem e o que conta                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cadastros enviados                   | Contas criadas, ativadas ou não (`auth.users`). O total mostra só quem ainda existe, porque as contas não ativadas somem em 7 dias; a série diária guarda o número do dia antes de elas sumirem.                                                                                                                                                                   |
| Contas ativadas                      | Perfis com a data de ativação (`app.user_profile`).                                                                                                                                                                                                                                                                                                                |
| Aceites no cadastro                  | Aceites da política e dos termos feitos no cadastro (`app.policy_acceptance`, canal `signup-form`). Uma pessoa que aceita uma versão nova conta de novo.                                                                                                                                                                                                           |
| Aceites em “Antes de começar”        | Aceites feitos em "Antes de começar" (canal `before-you-start`).                                                                                                                                                                                                                                                                                                   |
| Organizadores compartilhados criados | Organizadores da casa que existem hoje (`app.organizer`, tipo `shared`).                                                                                                                                                                                                                                                                                           |
| Convites enviados                    | Emails de convite contados pelo limite diário do app (`private.invite_quota`, tipo `app`). Esse contador é por dia UTC (das 21:00 às 21:00 de Brasília) e o banco apaga o contador de um dia que terminou no próximo convite. Por isso o total soma a série gravada desde que a tarefa diária entrou no ar, mais os contadores dos dias depois da última gravação. |
| Convites aceitos                     | Vínculos de membro em organizador compartilhado, pela data de entrada (`app.membership`, papel `member`).                                                                                                                                                                                                                                                          |
| Pessoas com o primeiro gasto         | Cada pessoa conta no dia do primeiro gasto que ela registrou, pela data de criação do lançamento. Ocorrências recorrentes e parcelas, escritas pelo banco, não contam.                                                                                                                                                                                             |

### Uso

- **Pessoas ativas em 7 e em 30 dias:** quem registrou ao menos um lançamento (gasto ou receita) no período. O banco não guarda a última visita de cada pessoa ao app, então essa é a medida de uso que existe. Ocorrências recorrentes e parcelas não contam.
- **Gastos registrados ontem:** gastos registrados pelas pessoas ontem, sem as ocorrências recorrentes e as parcelas.
- **Pessoas com cartão, caixinha e VR/VA ativos:** pessoas com ao menos um cartão, uma caixinha ou um VR/VA não arquivado.

### Saúde técnica

Do dia anterior, a partir de `private.request_metric` (as mesmas contas do `indicators.yml`, `observabilidade.md`):

- total de pedidos;
- erros inesperados, com o percentual (uma casa decimal; "—" num dia sem pedidos);
- p95 do tempo do registro de lançamento ("sem registros" quando ninguém registrou);
- para cada tarefa agendada, a última execução, com a data, se deu certo e as contagens que ela guarda (`private.job_run_log`). Para "Gravar a série diária", a contagem é o número de linhas gravadas.

### Série

Para cada número do funil e para "Gastos registrados", os últimos 30 dias até ontem, com a troca para 90 dias (`/admin?dias=90`). Os valores vêm de `private.daily_metric`, gravada todo dia às 03:00 de Brasília pela tarefa `record_daily_metrics` (`observabilidade.md`).

- O dia em que a tarefa ainda não rodava aparece como "sem registro", nunca como zero.
- A série começa no dia em que a tarefa entrou no ar; nada é reconstruído para trás.
- As linhas não têm prazo de apagamento, porque trazem só o dia, o nome do número e a contagem.
- O painel mostra a data da última gravação.

**Limite conhecido:** a tarefa grava os convites enviados de ontem lendo o contador do dia UTC. Se um convite for enviado entre 21:00 e 03:00 de Brasília, o banco já terá apagado o contador do dia anterior quando a tarefa rodar, e o número de convites de ontem fica menor do que foi. Os outros números não têm esse limite.

## Privacidade

As contagens agregadas, sem nenhuma pessoa, são dados anonimizados de uso interno, e não pedem uma versão nova da política de privacidade. Os registros do painel e da tarefa não escrevem identificadores: a linha de registro do painel leva só a rota `admin.panel`, o resultado e a duração.
