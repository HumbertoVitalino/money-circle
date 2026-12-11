# Rastreio — Intenção 261206

**Entradas:** `observability-setup-questions.md`, `construction/<unidade>/infrastructure-design/monitoring-design.md` de U1 a U7 (U7: "Não há rastreio distribuído") e `docs/operacao/observabilidade.md`.

**Não há rastreio distribuído, e esta etapa não acrescentou.** Cada pedido roda numa função da Vercel, que faz uma ou poucas chamadas ao banco. Não há filas nem outros serviços no caminho, a não ser o SMTP do Brevo nos convites.

## O que faz o papel do rastreio

| Mecanismo | Como funciona |
|---|---|
| `correlationId` | Gerado por pedido e devolvido no cabeçalho `x-correlation-id`. Aparece na mensagem de erro inesperado ("Código: …") e em toda linha de registro do pedido |
| Uma linha por pedido | `route`, `outcome`, `durationMs` e, em erro, `errorType` (lista fechada de campos, sem dado pessoal) |
| Blocos do painel (U4) | Uma linha por bloco, todas com o mesmo `correlationId`, para ver qual bloco atrasou ou falhou |
| Convite que não saiu | `invitation.email_failed`, com o mesmo `correlationId` da ação de convidar |

## Quando seria preciso rever

Se a aplicação ganhar uma fila, uma tarefa em segundo plano fora do `pg_cron` ou um segundo serviço, o `correlationId` precisa passar adiante, e um rastreio com OpenTelemetry passa a valer a pena. Nada disso acontece nesta intenção.
