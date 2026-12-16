# Desenho de Escala — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** os requisitos não funcionais da U7 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Requisito | Solução |
|---|---|
| NFR10.16 | Nenhuma consulta por pedido para quem aceitou: aceite e último uso no cookie assinado; a sessão viva no mesmo comando de abertura da transação. Um teste de integração conta as consultas numa página Início antes e depois. |
| NFR10.17 | `cleanup_unactivated_users` apaga com `limit 500` por execução, uma vez por dia; o que sobra fica para o dia seguinte, e a fila aparece na consulta diária (observability-design). |
| NFR10.18 | `policy_acceptance` com índice por `(person_id, accepted_at desc)` e a restrição única por pessoa e versões; uma linha por pessoa e versão. |

**Estado sem servidor:** nada da U7 fica na memória das funções da Vercel; sessão, aceite e último uso vivem no provedor, no banco e nos cookies, então qualquer instância atende qualquer pedido.
