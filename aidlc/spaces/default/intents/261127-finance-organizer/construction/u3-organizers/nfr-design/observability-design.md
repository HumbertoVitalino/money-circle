# Desenho de Observabilidade — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `observability-requirements.md`, `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md` e `tech-stack-decisions.md` da U3; `functional-spec.md`; o `Result` em `contract-summary`.

Usa o registrador e a métrica `private.request_metric` da U1 (NFR13.9).

| Ação | Código |
|---|---|
| Criar, trocar e apagar organizador | `organizer.create`, `organizer.switch`, `organizer.delete` |
| Convidar, reenviar e cancelar | `invitation.create`, `invitation.resend`, `invitation.cancel` |
| Abrir e aceitar | `invitation.open`, `invitation.accept` |
| Sair e remover | `membership.leave`, `membership.remove` |

- **Provedor de email (NFR13.10):** as falhas gravam `invitation.email_failed` com o tipo do erro do SMTP (tempo esgotado, recusa, autenticação), sem endereço.
- **Contagem diária:** o contador da aplicação em `private.invite_quota` é a contagem de emails de convite do dia, consultada no acompanhamento manual da U1.
- **Sem dados pessoais (NFR13.8):** nenhum campo leva email, nome, nome de organizador ou código.
