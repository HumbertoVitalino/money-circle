# Volta atrás

Cada publicação passa por migrar, publicar e conferir (`deliver.yml`). Toda migração precisa funcionar também com o código da publicação anterior, então voltar o código é sempre possível.

| Problema                                  | Como voltar                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Publicação com defeito no código          | Volta instantânea da Vercel para a publicação anterior; depois, um pull request de correção pelo fluxo normal                        |
| Migração com defeito                      | Migrações não são desfeitas: uma migração nova corrige o problema pelo fluxo normal. A volta instantânea da Vercel continua possível |
| Dados perdidos ou corrompidos em produção | Restauração do backup mais recente (`backup.md`)                                                                                     |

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

## Exclusão de conta

A exclusão de conta não tem volta por desenho. Uma restauração de backup é sempre seguida de `ops:redelete` (`backup.md`), para não trazer de volta quem se excluiu.
