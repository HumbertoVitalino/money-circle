# Estratégia de publicação: página de apresentação

## Estratégia

A publicação é **direta, por troca**: a Vercel serve a publicação nova assim que ela fica pronta, e a anterior fica guardada para a volta imediata.

Não há canário nem flag de funcionalidade, pelos motivos abaixo:

- a página é pública e sem dados;
- o app logado não muda de comportamento;
- quem já tem sessão continua indo de `/` para o Painel;
- não há migração.

## Caminho até produção (Q3: A)

```mermaid
flowchart LR
  A["feature/sales-landing-page"] -->|"PR, ci verde, merge commit"| B["develop"]
  B -->|"deliver.yml"| C["homologação<br/>orcabeto-homologacao.vercel.app"]
  C -->|"entrega-homologacao verde<br/>+ lista de liberacao.md"| D["PR develop → main<br/>(quando você decidir)"]
  D -->|"deliver.yml"| E["produção"]
```

Em texto:

1. Pull request de `feature/sales-landing-page` para `develop`, com merge commit, depois de `ci` verde. O merge é feito por você.
   - A branch saiu de `docs/261206-operation`, então o pull request também leva os registros de Operação da intenção 261206, se eles ainda não estiverem em `develop`.
2. O merge em `develop` publica em homologação (`deliver.yml`, Preview, com endereço fixo).
3. O `conferir` roda tudo, incluindo o Lighthouse novo de `/`, e marca `entrega-homologacao`.
4. A página é usada em homologação.
5. A promoção de `develop` para `main` é **um pull request separado, quando você decidir**. Antes do merge, você marca a seção "Intenção 261211" de `docs/operacao/liberacao.md`, com a revisão do texto da política `2026-12-v3`.
   - A promoção leva tudo o que estiver em `develop`, incluindo as quatro fatias da intenção 261206, se ainda não estiverem em produção.
   - Por isso, ela segue a lista inteira de `liberacao.md`, inclusive o backup do dia se houver migração.

## Portões

| Portão | Onde | O que exige |
| --- | --- | --- |
| `ci` | PR para `develop` e para `main` | Tipos, lint, formatação, testes, cobertura de 80% e ponta a ponta |
| `entrega-homologacao` | Commit de `develop` | Saúde, email, configuração, legais, Google, ponta a ponta, Lighthouse do painel e da fatura, e Lighthouse de `/` (novo) |
| Lista de liberação | PR de `develop` para `main` | Seção nova da intenção 261211, mais as que já existem |
| `entrega-producao` | Commit de `main` | As conferências de produção |

## Matriz de ambientes

| | Local | Homologação | Produção |
| --- | --- | --- | --- |
| `/` sem sessão | Página de apresentação | Página de apresentação | Página de apresentação |
| `robots.txt` | `Disallow: /` | `Disallow: /` | Libera as páginas públicas, bloqueia o app, aponta o `sitemap.xml` |
| `sitemap.xml` | Endereços de `APP_ORIGIN` | Endereços de `APP_ORIGIN` | Endereços do domínio de produção |
| Lighthouse de `/` | À mão (`cd-config.md`) | Automático no `conferir` | Não automático; um item da lista de liberação depois do merge |
| Política em vigor | `2026-12-v3` (desde 2026-12-11) | `2026-12-v3` | `2026-12-v3`, na promoção |

## Efeito nas pessoas

- **Toda conta** passa uma vez por "Antes de começar" para aceitar a política `2026-12-v3` (FR6.2). A conta de teste de homologação já aceita pela semente.
- **Na primeira visita**, aparece o aviso de cookies, em qualquer tela. Depois de "Aceitar", ele não volta enquanto a versão do aviso não mudar.
