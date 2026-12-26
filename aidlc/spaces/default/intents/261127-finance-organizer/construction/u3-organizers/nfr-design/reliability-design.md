# Desenho de Confiabilidade — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U3; `functional-spec.md`; os eventos na mesma transação em `contract-summary`.

O desenho da U1 continua (NFR12.1 para o backup).

| Requisito | Tratamento |
|---|---|
| NFR9.11 (criar) | `create_shared_organizer` e a publicação de `OrganizerCreated` rodam na mesma transação; a falha de Categories desfaz tudo |
| NFR9.12 (apagar e exclusão) | Tudo na transação de quem pede. Repetir não acha participação ativa nem organizador e termina sem erro |
| NFR9.13 (email) | Ordem: commit, depois o envio pelo adaptador SMTP com prazo de 5 s. Sem commit, não há envio. Falha ou demora devolvem o aviso de BR10.7. Não há nova tentativa automática |
| NFR9.14 (concorrência) | Aceite: o índice único de participação ativa por pessoa e organizador, com `on conflict do nothing`. Convite repetido: o índice único por organizador e email, que vira reenvio. Encerramento duplo: `end_membership` só encerra quem está ativo; o segundo pedido encontra a participação encerrada e não faz nada. Dona única: o índice único parcial de dona ativa |
| NFR9.15 (digitado) | Os formulários guardam o que foi digitado até o sucesso, como na U1 e na U2 |

Os testes de concorrência abrem duas conexões e disparam os pedidos ao mesmo tempo.
