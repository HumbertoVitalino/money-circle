# Matriz de Escalonamento — Intenção 261206

**Entradas:** `incident-response-questions.md` (Q1: A), `incident-plan.md`, `operation/observability-setup/alarms.md` e `dashboards.md`, `construction/<unidade>/nfr-design/security-design.md` e `infrastructure-design/infrastructure-specification.md` de U1 a U7, e `team.md` (projeto solo).

Não há escala de plantão: o projeto é solo. "Escalonar" quer dizer levar o problema ao fornecedor certo, ou à autoridade, quando ele não pode ser resolvido no código.

| Severidade | Quem é avisado | Por onde | Resposta | Escalonar para | Quando escalonar |
|---|---|---|---|---|---|
| P1: produção fora do ar | Você | Email do monitor; email do GitHub (`entrega-producao`) | Na hora em que vir; voltar em até 4 h (RTO) | Suporte do Supabase ou da Vercel, conforme a causa | Quando a página de status do fornecedor mostrar falha, ou quando o projeto não reativar em 30 min |
| P1: dado pessoal exposto | Você | Quem perceber (uma pessoa, um provedor, um teste) | Na hora: conter | A ANPD e as pessoas afetadas | Em até 3 dias úteis, se houver risco ou dano relevante (`incidentes.md`) |
| P1: dado perdido | Você | Uma pessoa avisa; somas que não fecham | Parar as publicações e restaurar | Suporte do Supabase, se a perda vier do serviço | Antes de restaurar, para saber se há uma cópia do lado deles |
| P2 | Você | Email do GitHub (indicadores, `auth-config`) | No mesmo dia | Brevo (emails), Google Cloud (login) | Quando a falha estiver no serviço, e não no código |
| P3 | Você | Email do GitHub (indicadores) | Na próxima entrega | — | — |

## Contatos

| Quem | Onde |
|---|---|
| Você | O email das notificações do GitHub e o do monitor, que você cadastra ao criar a conta |
| Contato público do produto | `contato@orcabeto.com.br`, que encaminha para a sua caixa pela Cloudflare |
| Supabase | <https://supabase.com/dashboard/support/new> e <https://status.supabase.com> |
| Vercel | <https://vercel.com/help> e <https://www.vercel-status.com> |
| Brevo | O painel do Brevo, em Suporte |
| Google Cloud | O console do Google Cloud |
| ANPD | O site da ANPD, em comunicação de incidente de segurança |

Nenhum email pessoal fica no repositório: o contato público é o do domínio, e as notificações vão para a conta do GitHub.
