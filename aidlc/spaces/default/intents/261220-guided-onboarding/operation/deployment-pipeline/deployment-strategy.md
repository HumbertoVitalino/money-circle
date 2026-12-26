# Estratégia de publicação: primeiros passos guiados

## Estratégia

É a mesma do projeto: publicação direta (recreate) na Vercel, sem canário nem flags de funcionalidade. A promoção entre ambientes é feita por pull request, e a migração roda antes do código, no mesmo fluxo.

| Etapa | Gatilho | Portão |
| --- | --- | --- |
| Pull request `feature/guided-onboarding` → `develop` | você faz o merge (merge commit) | verificação `ci` verde, com o `npm run verify` completo, inclusive a rodada que o Build and Test deixou para o CI |
| Homologação | o merge em `develop` dispara o `deliver.yml`: migrar (aplica `20261220182135_onboarding_first_steps.sql`), publicar, semear, conferir | `entrega-homologacao` verde: saúde, ponta a ponta com a conta fixa chegando ao Painel, e Lighthouse |
| Conferência à mão em homologação | você, pela seção da intenção 261220 de `docs/operacao/liberacao.md` | compartilhar no celular, entrar pelo Google como convidado, convite com outra conta, contas antigas no Painel |
| Teste com 3 duplas novas (NFR6) | você, em homologação (Q2 A) | pelo menos 2 das 3 duplas chegam sozinhas às duas pessoas no mesmo organizador. Com menos, a intenção não está pronta |
| Decisão sobre a política de privacidade | você, como dono do produto, na lista de `liberacao.md` (Q3 A) | decidir se os dois dados novos pedem uma versão nova da política. Se pedirem, ela entra por um pull request próprio antes da promoção |
| Produção | merge de `develop` em `main` | `ci` e `entrega-homologacao` verdes, a lista de `liberacao.md` conferida, o backup de produção do dia (a promoção leva migração) e a infraestrutura de produção pronta (`docs/operacao/producao.md`) |

## Por que publicação direta serve aqui

- A migração só acrescenta: duas colunas vazias, duas funções e um gatilho. O código anterior funciona com elas, e voltar o código não exige voltar o banco (`rollback-runbook.md`).
- O fluxo novo vale para todo mundo ao mesmo tempo. Uma flag para mostrar os passos guiados a uma parte das contas acrescentaria um segundo caminho de entrada para manter, e o projeto não usa flags.
- O risco que sobra é de produto: a dupla nova não chegar ao mesmo organizador. Ele é medido em homologação, pelo teste com as 3 duplas, antes de qualquer promoção (Q2 A).
- A produção ainda não foi publicada (`docs/operacao/ambientes.md`, seção 8). A primeira promoção leva tudo o que está em `develop` de uma vez (`team.md` › Deployment), inclusive as intenções anteriores.

## Ordem até a produção (Q2 A, Q3 A)

1. Enviar `feature/guided-onboarding`, abrir o pull request para `develop` e esperar `ci` verde.
2. Seu merge em `develop` e `entrega-homologacao` verde.
3. A conferência à mão da seção 261220 de `liberacao.md`.
4. O teste com as 3 duplas novas, anotando onde cada uma parou ou hesitou.
5. Sua decisão sobre a política de privacidade. Se for publicar uma versão nova, ela entra por um pull request próprio, e o plano dele inclui entrar com a conta fixa de homologação e aceitar de novo, senão a conferência para em "Antes de começar".
6. O resto da lista de `liberacao.md` e o backup de produção do dia (`scripts/backup.sh`).
7. Merge de `develop` em `main`: o `deliver.yml` migra, publica e confere a produção.

A decisão de cada passo e os merges são seus.
