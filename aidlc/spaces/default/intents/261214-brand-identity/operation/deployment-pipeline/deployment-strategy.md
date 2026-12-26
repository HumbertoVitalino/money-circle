# Estratégia de publicação: identidade visual Aconchego

## Estratégia

A mesma do projeto: publicação direta (recreate) na Vercel, sem canário nem flags de funcionalidade, com a promoção entre ambientes feita por pull request.

| Etapa | Gatilho | Portão |
| --- | --- | --- |
| Pull request `feature/brand-identity-rest` → `develop` (PR #22, U4) | você faz o merge (merge commit) | verificação `ci` verde (já está) |
| Homologação | o merge em `develop` dispara o `deliver.yml` | `entrega-homologacao` verde: saúde, ponta a ponta com a conta fixa e Lighthouse de `/` em 0,9 ou mais |
| Modelos do Auth em homologação | você, com `scripts/apply-auth-config.mjs` (Q2 A) | os três emails chegam no Gmail com a marca nova |
| Conferência à mão e rodada com quem testou | você, pela seção da intenção 261214 em `docs/operacao/liberacao.md` (Q3 A) | pelo menos 5 pessoas viram a versão nova em homologação |
| Produção | o merge de `develop` em `main` | `ci` e `entrega-homologacao` verdes; a lista de `liberacao.md`; a infraestrutura de produção pronta (`docs/operacao/producao.md`) |
| Modelos do Auth em produção | você, logo depois da publicação de produção | os emails de produção chegam com a marca nova |

## Por que publicação direta serve aqui

- A intenção muda só a camada visual: nenhuma migração, nenhuma regra, nenhum dado. Voltar o código devolve a identidade anterior inteira, sem sobra no banco.
- Cada fatia já foi publicada e usada em homologação antes da seguinte (D-13), e o CI conferiu os fluxos antigos com a composição nova (177 testes de ponta a ponta com axe).
- A produção ainda não foi publicada: a primeira promoção leva tudo o que está em `develop` de uma vez (`team.md` › Deployment), inclusive as intenções anteriores.

## Ordem na produção (Q3 A)

1. PR #22 em `develop` e `entrega-homologacao` verde.
2. Modelos do Auth aplicados em homologação e conferidos no Gmail.
3. A lista da intenção 261214 em `liberacao.md` conferida, com a rodada de quem testou.
4. A infraestrutura de produção pronta e o resto da lista de `liberacao.md` (backup do dia, porque a promoção leva migrações de intenções anteriores).
5. Merge de `develop` em `main`: o `deliver.yml` migra, publica e confere a produção.
6. Modelos do Auth aplicados em produção.

A decisão de cada passo e os merges são seus.
