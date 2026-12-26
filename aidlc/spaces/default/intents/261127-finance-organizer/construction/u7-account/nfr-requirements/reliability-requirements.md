# Requisitos de Confiabilidade — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `functional-spec.md` (F1–F8) e `rules.md` da U7, NFR9 e NFR12 de `requirements`, o evento `AccountDeleted` e a regra de mesma transação em `contract-summary` e a stack da U1 (`technology-stack`).

Sem meta formal de disponibilidade (NFR9). Falhas aparecem com mensagem clara e nunca deixam nada pela metade.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.29 | A exclusão é tudo ou nada, inclusive a remoção no provedor. | Teste de integração que faz falhar, uma de cada vez, a reação de Organizers, a dos cartões, a remoção do perfil e a remoção no provedor: em todos os casos nada é apagado e a pessoa continua entrando. | NFR9, BR21.17 |
| NFR9.30 | Dois pedidos de exclusão da mesma pessoa ao mesmo tempo apagam uma vez só. | Teste de integração com dois pedidos simultâneos: um conclui, o outro termina sem erro técnico e sem apagar mais nada. | NFR9, BR21.18 |
| NFR9.31 | A ativação grava perfil, aceite e `AccountActivated` juntos, e duas ativações simultâneas criam um perfil e um espaço pessoal. | Teste de integração com duas ativações simultâneas e com falha injetada no aceite. | NFR9, BR21.3 |
| NFR9.32 | Falha do Google, do envio de email ou do provedor mostra a mensagem da regra e não perde o que foi digitado. | Testes de integração com o provedor simulado falhando: T1 com "Não foi possível entrar com o Google. Tente de novo."; T2 com a mesma resposta neutra de NFR14.13, e o erro registrado sem email. | NFR9, BR21.8, BR21.9, BR21.22 |
| NFR9.33 | Uma versão nova publicada com a tela "Antes de começar" aberta não grava um aceite da versão antiga. | Teste de integração: aceitar a versão mostrada depois de trocar a atual é recusado sem gravar. | NFR9, BR21.4 |
