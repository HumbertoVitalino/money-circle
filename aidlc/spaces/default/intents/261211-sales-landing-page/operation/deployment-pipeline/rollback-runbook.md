# Volta atrás: página de apresentação

Esta entrega só muda código, sem migração. Voltar atrás é voltar o código, como em `docs/operacao/volta-atras.md`, na seção "Voltar o código (Vercel)".

## Quando voltar

- `/` responde erro (5xx) ou fica em branco para quem não entrou.
- Quem tem sessão não chega mais ao Painel a partir de `/`.
- O aviso de cookies cobre botões do app e impede usar alguma tela.
- "Antes de começar" não deixa aceitar a política `2026-12-v3`, e as contas ficam presas nele.
- Em homologação, a `entrega-homologacao` ficou vermelha e o motivo não se corrige rápido por um pull request.

## Como voltar

| Ambiente | Passo | Conferir depois |
| --- | --- | --- |
| Produção | Vercel → Deployments → a publicação anterior → **Instant Rollback** | `/api/saude` responde `ok`; entrar e chegar ao Painel |
| Homologação | Apontar o endereço fixo para a publicação anterior: `npx vercel alias set <url-anterior> orcabeto-homologacao.vercel.app` | O mesmo, em `orcabeto-homologacao.vercel.app` |

Depois da volta, a correção chega pelo fluxo normal: pull request para `develop`, `entrega-homologacao` verde e só então nova promoção. Não se edita nada à mão na Vercel nem no banco.

## O que acontece com os dados

- **Aceites da política `2026-12-v3`:** ficam guardados. O código anterior volta a usar a `2026-12-v2` como a política em vigor.
  - Quem já tinha aceitado a v2 segue normalmente.
  - Uma conta criada depois da publicação, que só aceitou a v3, passa uma vez por "Antes de começar" para aceitar a v2.
  - Nada a corrigir no banco. Quando a correção for publicada, a v3 volta a valer, e quem não a aceitou passa por "Antes de começar" de novo.
- **Versão de referência v3 semeada em homologação** (`scripts/seed-reference-versions.mjs`): pode ficar. Ela é idempotente e não atrapalha o código anterior.
- **Cookie `cookie_consent` nos navegadores:** o código anterior não o lê. Ele fica sem efeito até expirar (um ano) ou até a correção voltar ao ar.

## Mudanças do fluxo de publicação

O passo novo do Lighthouse, o `lighthouserc.landing.json` e o cookie de consentimento nas medidas do painel são código. Eles voltam por pull request, como qualquer mudança.

Se o Lighthouse de `/` reprovar em homologação por um motivo de fora da página, por exemplo um pico de lentidão da Vercel:

- rode de novo só o trabalho (Actions → deliver → Re-run failed jobs);
- não baixe as notas mínimas: elas não podem ser reduzidas para um passo passar.

## Quem decide e quem faz

O projeto é solo: quem decide voltar e quem faz a volta é você, pelo painel da Vercel ou pela CLI com o seu token. Não há escalonamento além disso.
