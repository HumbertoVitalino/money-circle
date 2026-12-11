# Desenho de Escala — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos: NFR10.1–NFR10.4 e NFR5.1 de `construction/u1-walking-skeleton/nfr-requirements/scalability-requirements.md`.
- Stack: `tech-stack-decisions.md`.
- Entidades: `construction/u1-walking-skeleton/functional-design/functional-spec.md` e as entidades da U1.
- Publicação única: `inception/contract-design/contract-summary.md`.

| Requisito | Desenho |
|---|---|
| NFR10.1 — servidor sem estado | Cada pedido lê a sessão do cookie e os dados do banco. Nada fica em memória entre pedidos além do pool de conexões, que só reaproveita a conexão. A Vercel pode abrir quantas execuções precisar. |
| NFR10.2 — pooler em modo de transação | A conexão usa o endereço do pooler do Supabase na porta do modo de transação. O driver fica com 1 conexão por execução e sem preparação de consultas no servidor, que o modo de transação não suporta. |
| NFR10.3 — índices | `transaction (organizer_id, occurred_on desc, created_at desc, id desc)` para a lista; `transaction (author_membership_id, idempotency_key)` único para a chave contra duplicados; `membership (person_id, status)` e `membership (organizer_id, status)` para `is_active_member`; `category (organizer_id, kind, sort_order)`; `organizer (personal_owner_id)` único. |
| NFR10.4 — crescer trocando de plano | Nada depende de um recurso exclusivo do plano gratuito. Trocar de plano aumenta as conexões do pooler, o tamanho do banco e as execuções da Vercel sem mudar código. |
| NFR5.1 — centavos inteiros | `amount_cents` é `integer` no banco (cabe R$ 9.999.999,99 = 999.999.999); somas são feitas em `bigint` no banco e em `number` inteiro seguro no TypeScript. O `Money` recusa valores não inteiros e somas acima do inteiro seguro. |

## Limites do plano gratuito a acompanhar

| Recurso | Uso esperado no lançamento | O que fazer ao chegar perto |
|---|---|---|
| Tamanho do banco | Menos de 50 MB no primeiro ano (3,6 mi de lançamentos é o teto de projeto, muito acima do lançamento) | Trocar de plano |
| Conexões do pooler | Menos de 10 simultâneas | Trocar de plano |
| Execuções da Vercel | Poucas mil por dia | Trocar de plano |

Os números exatos de cada plano são conferidos na documentação no B1 (`external-dependency-map.md`).
