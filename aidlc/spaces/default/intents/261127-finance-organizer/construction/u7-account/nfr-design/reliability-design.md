# Desenho de Confiabilidade — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** os requisitos não funcionais da U7 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Requisito | Solução |
|---|---|
| NFR9.29 | A exclusão inteira é uma transação: reações, `app.delete_my_account()` e a remoção em `auth.users` (security-design §6). Os testes injetam falha em cada reação, na remoção do perfil e na remoção em `auth.users` (com um gatilho de teste que recusa o `DELETE`) e conferem que nada mudou e que a pessoa ainda entra. |
| NFR9.30 | Dois pedidos simultâneos: o primeiro comando da exclusão é `app.lock_my_account()` (`select … for update` em `auth.users`). O segundo pedido espera a trava; quando o primeiro grava, a linha não existe mais, a função devolve `false` e o caso de uso termina sem publicar nada, levando à T1 com "conta já excluída" (security-design §6). As reações a `AccountDeleted` já são idempotentes. O teste de integração abre as duas transações em paralelo e confere uma exclusão e nenhum erro técnico. |
| NFR9.31 | A ativação continua com `INSERT … ON CONFLICT DO NOTHING` (U1) e agora grava o aceite na mesma transação; uma falha no aceite desfaz perfil e evento. |
| NFR9.32 | O cliente do Supabase Auth mantém o tempo limite de 5 s da U1. Falha do Google: `/auth/google/retorno` leva à T1 com a mensagem de BR21.8. Falha do envio de email ou 429: a mesma resposta neutra de NFR14.13, com o código registrado. O que foi digitado fica no estado do formulário (BR21.22). |
| NFR9.33 | "Continuar" envia as versões mostradas; o servidor compara com as atuais antes de gravar e recusa sem efeito quando diferem. |

**Tarefas agendadas:** `revoke_idle_sessions`, `cleanup_unactivated_users`, `purge_deletion_log` e `purge_recovery_link_use` rodam em UTC (06:15, 06:30, 06:45 e 07:00) e são idempotentes: rodar duas vezes ou atrasar um dia não muda o resultado. Uma execução que falha é repetida na próxima, e a falha aparece na consulta diária.

**Backup e restauração (NFR12.2, NFR12.3):** retenção por data (35 dias) no roteiro de backup; a lista de exclusões é exportada com cada backup e reaplicada logo depois de uma restauração pelo script `ops:redelete`, que roda o mesmo caso de uso de exclusão (security-design §11).
