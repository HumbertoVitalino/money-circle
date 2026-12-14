# Volta atrás: ajustes antes da primeira subida e painel administrativo

Esta entrega traz uma migração que só acrescenta. Voltar atrás é voltar o **código**, como em `docs/operacao/volta-atras.md`, seção "Voltar o código (Vercel)". A migração não é revertida: as migrações só vão para a frente (`team.md` › Deployment).

## Quando voltar

- `/admin` mostra o painel para uma conta que não está em `private.admin`. É falha de segurança: volte na hora e corrija por uma migração nova.
- `/cartoes` ou `/investimentos` ficam inacessíveis para quem já aceitou os textos em vigor, por exemplo num laço entre a tela e "Antes de começar".
- A página de apresentação ou o Perfil respondem erro (5xx).
- Em homologação, a `entrega-homologacao` ficou vermelha e o motivo não se corrige rápido por um pull request.

## Como voltar

| Ambiente | Passo | Conferir depois |
| --- | --- | --- |
| Produção | Vercel → Deployments → a publicação anterior → **Instant Rollback** | `/api/saude` responde `ok`; entrar e chegar ao Painel |
| Homologação | Apontar o endereço fixo para a publicação anterior: `npx vercel alias set <url-anterior> orcabeto-homologacao.vercel.app` | O mesmo, em `orcabeto-homologacao.vercel.app` |

Depois da volta, a correção chega pelo fluxo normal: pull request para `develop`, `entrega-homologacao` verde e só então nova promoção. Não se edita nada à mão na Vercel. No banco, só se mexe por migração nova, com uma exceção: o cadastro do administrador, que é por SQL (`admin.md`).

## O que acontece com o banco

O código anterior não conhece nada do que a migração acrescenta, então nada disso o atrapalha:

- **`private.admin` e `private.daily_metric`:** ficam como estão, sem uso.
- **`app.admin_overview` e `app.admin_series`:** ficam sem uso.
- **Tarefa `record_daily_metrics`:** continua gravando a série às 03:00 de Brasília. Isso é bom: a série não perde dias enquanto a correção não chega.
  - Para parar a tarefa: `select cron.unschedule('record_daily_metrics');`, como dono do banco.
  - Quando a correção chegar, ela volta por uma migração nova que a agende de novo.
- **Problema nos dados de uma função ou da tarefa:** corrija por uma migração nova que substitua a função (`create or replace`). Nunca edite a migração aplicada.

## Tirar o acesso de um administrador

Se a conta errada foi cadastrada, tire-a com o SQL de `docs/operacao/admin.md` (`delete from private.admin ...`), como dono do banco. Isso vale na hora e não depende de publicação.

## Mudanças do fluxo de publicação

A conferência nova (404 de `/admin` em `e2e/homologacao/entrega.spec.ts`) é código e volta por pull request, como qualquer mudança. Se ela reprovar, é sinal de que a conta de teste foi cadastrada como administradora, ou de que a regra de acesso quebrou. Confira `private.admin` em homologação antes de rodar de novo.

## Quem decide e quem faz

O projeto é solo: quem decide voltar e quem faz a volta é você, pelo painel da Vercel ou pela CLI com o seu token. Não há escalonamento além disso.
