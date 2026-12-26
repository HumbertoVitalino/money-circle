# Volta atrás: primeiros passos guiados

Voltar atrás nesta intenção é voltar o **código**, como em `docs/operacao/volta-atras.md`, seção "Voltar o código (Vercel)". A migração fica no banco, porque só acrescenta, e o código anterior funciona com ela. As migrações só vão para a frente: uma correção no banco entra por uma migração nova, nunca editando ou apagando `20261220182135_onboarding_first_steps.sql`.

## Quando voltar

- Uma pessoa que entra fica presa indo e voltando entre o Painel e os passos guiados, ou cai numa tela em branco ou com erro (5xx) depois de entrar.
- Uma conta que já tinha renda ou organizador compartilhado deixa de chegar ao Painel.
- O convite deixou de funcionar: o link não abre o convite, aceitar dá erro, ou a pessoa convidada que entra pelo Google cai no Painel sem entrar no organizador.
- "Antes de começar" deixa de aparecer para quem não aceitou os textos, ou deixa a pessoa passar sem aceitar.
- Em homologação, a `entrega-homologacao` ficou vermelha e o motivo não se corrige rápido por um pull request.

Um resultado fraco no teste com as 3 duplas não é motivo para voltar: ele vira ajuste por pull request, e a intenção só não vai para produção.

## Como voltar o código

| Ambiente | Passo | Conferir depois |
| --- | --- | --- |
| Produção | Vercel → Deployments → a publicação anterior → **Instant Rollback** | `/api/saude` responde `ok`; entrar com uma conta antiga e chegar ao Painel; abrir um convite pendente |
| Homologação | Apontar o endereço fixo para a publicação anterior: `npx vercel alias set <url-anterior> orcabeto-homologacao.vercel.app` | O mesmo, em `orcabeto-homologacao.vercel.app` |

Depois da volta, a correção chega pelo fluxo normal: pull request para `develop`, `entrega-homologacao` verde e só então nova promoção. Não se edita nada à mão na Vercel.

## O que acontece com o banco

- **As colunas e as funções ficam.** O código anterior não lê `usage_mode` nem `first_steps_dismissed_at` e não chama `app.set_my_usage_mode` nem `app.dismiss_my_first_steps`. Não é preciso desfazer nada no banco para voltar o código.
- **O que as pessoas gravaram fica guardado.** As escolhas de uso e as dispensas do cartão feitas enquanto o código novo esteve no ar continuam nas colunas. Quando a correção for publicada, cada pessoa volta a ver o que tinha escolhido.
- **`welcome_deferred_at`:** o código novo passou a usar essa coluna para marcar "saiu dos passos". O código anterior usava a mesma coluna para "deixou as boas-vindas para depois". Quem tocou "Fazer depois" no código novo não vê as boas-vindas antigas depois da volta. É o mesmo efeito, sem erro.
- **Convites enviados pelo código novo:** o banco continua guardando só o hash do código, como antes. Um link compartilhado pela conversa abre a mesma página `/convite` que o código anterior já atende.
- **Se o problema estiver na migração**, e não no código: a correção é uma migração nova, por pull request. Para tirar as colunas, primeiro publica-se um código que não as usa e, numa entrega seguinte, uma migração que as remove (a regra das duas entregas de `team.md` › Deployment). Dados perdidos em produção voltam pelo backup do dia, feito antes da promoção (`docs/operacao/backup.md`).

## Quem decide e quem faz

O projeto é solo: quem decide voltar e quem faz a volta é você, pelo painel da Vercel ou pela CLI com o seu token. Não há escalonamento além disso.
