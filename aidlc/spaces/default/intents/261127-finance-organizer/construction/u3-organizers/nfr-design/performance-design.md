# Desenho de Desempenho — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U3; `functional-spec.md`; `contract-summary`.

| Requisito | Como |
|---|---|
| NFR1.8 (seletor) | `listMyOrganizers` numa consulta, com o índice de participações ativas por pessoa; chega com a página, sem pedido ao abrir |
| NFR1.9 (troca) | A troca grava o último usado e recarrega o início no servidor; a página de início é a mesma da U1, com o orçamento da U1 |
| NFR1.10 (ações) | Cada ação é uma transação curta. O email sai depois do commit, com prazo próprio de 5 s, e não conta na métrica da ação |
| NFR1.11 (apagar grande) | Apagar é algumas instruções por tabela, cada uma dentro do `statement_timeout` de 5 s do papel `app_server`. O teste mede com 5.000 lançamentos apagados pelo dono das migrações, no papel do Ledger, e 10 membros. A medida completa, com o assinante do Ledger, é repetida na U4. O `maxDuration` da função na Vercel é conferido quando o projeto for criado |
| NFR2.3 (caminho mínimo) | O registro rápido já usa o organizador atual (U1); o teste ponta a ponta da U1 roda também num compartilhado |

Sem cache: os dados são pequenos e mudam por ação da pessoa.
