# Desenho de Escala — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U3; `functional-spec.md`; `contract-summary`.

## Índices novos (NFR10.7)

- `membership (person_id) where status = 'active'`: o seletor e o "já é membro".
- `membership (organizer_id, joined_at) where status = 'active'`: a aba Membros e a posse para o mais antigo.
- `invitation (token_hash)` único: o aceite e a prévia.
- `invitation (organizer_id, invited_email)` único: o convite pendente por email.
- `invitation (invited_email)`: a limpeza na exclusão da conta.

O teste confere o uso de índice nas consultas do seletor e do aceite, com `VACUUM ANALYZE` antes.

## Volume (NFR10.8)

Sem limite nem paginação. A aba Membros e o seletor rolam; um teste de componente com 50 membros e 20 organizadores confere que nada é cortado.
