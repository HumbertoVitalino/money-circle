# Volta atrás: identidade visual Aconchego

Esta intenção não traz migração. Voltar atrás é voltar o **código**, como em `docs/operacao/volta-atras.md`, seção "Voltar o código (Vercel)". Os modelos de email do Auth são a única parte que vive fora do código publicado e voltam por um passo próprio.

## Quando voltar

- Uma tela do app responde erro (5xx) ou fica em branco depois da publicação.
- Um fluxo que existia deixou de funcionar: registrar um gasto, abrir uma folha, entrar, criar conta, aceitar um convite.
- O tema escolhido não é respeitado na primeira pintura, ou o botão de tema prende a página num tema.
- Texto ilegível num dos temas (contraste quebrado) numa tela com valores em dinheiro.
- Em homologação, a `entrega-homologacao` ficou vermelha e o motivo não se corrige rápido por um pull request.

Uma opinião ruim sobre a aparência na rodada com quem testou não é motivo de volta: ela vira ajuste por pull request.

## Como voltar o código

| Ambiente | Passo | Conferir depois |
| --- | --- | --- |
| Produção | Vercel → Deployments → a publicação anterior → **Instant Rollback** | `/api/saude` responde `ok`; `/` e "Entrar" abrem; entrar e chegar ao Painel |
| Homologação | Apontar o endereço fixo para a publicação anterior: `npx vercel alias set <url-anterior> orcabeto-homologacao.vercel.app` | O mesmo, em `orcabeto-homologacao.vercel.app` |

Depois da volta, a correção chega pelo fluxo normal: pull request para `develop`, `entrega-homologacao` verde e só então nova promoção. Não se edita nada à mão na Vercel.

Cuidado com a ordem das publicações desta intenção: voltar para a publicação anterior ao PR #22 tira só a U4 (as telas do app voltam ao desenho antigo, sobre os tokens novos). Para tirar a identidade inteira, volte para a publicação anterior ao PR #19.

## Os modelos de email do Auth

Voltar o código não volta os modelos do Auth, que ficam guardados no projeto Supabase do ambiente.

- Se só o código voltou, os modelos novos continuam funcionando: o logotipo deles vem de `/email/logo.png`, que existe desde o PR #21. Se a volta for para antes do PR #21, essa rota some e o logotipo dos emails aparece quebrado.
- Para voltar os modelos: em `git`, pegue `supabase/templates/confirmation.html` e `recovery.html` da versão anterior (`git show afdbb61~1:supabase/templates/confirmation.html`), ponha no lugar numa branch de correção e rode `scripts/apply-auth-config.mjs` no ambiente, com o seu token. A correção definitiva entra por pull request, como qualquer mudança.

## O que acontece com o banco

Nada. Esta intenção não criou, mudou nem apagou tabela, coluna, função ou dado. A escolha de tema de cada pessoa fica num cookie do aparelho, que o código anterior também lê.

## Quem decide e quem faz

O projeto é solo: quem decide voltar e quem faz a volta é você, pelo painel da Vercel ou pela CLI com o seu token. Não há escalonamento além disso.
