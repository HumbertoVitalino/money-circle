# Registro da publicação: identidade visual Aconchego

## Resumo

A U4 (telas do app), última unidade da intenção, foi publicada em homologação em 2026-12-16 e a entrega ficou verde. As cinco unidades da intenção estão agora em `develop` e em homologação. A produção não foi publicada: a promoção de `develop` para `main` é decisão sua (`deployment-strategy.md`, Q3 A).

| Item | Valor |
| --- | --- |
| Pull request | #22, `feature/brand-identity-rest` → `develop` |
| Merge | feito por você em 2026-12-16 às 09:50:46 UTC, merge commit `51710363` |
| Execução do `deliver.yml` | 49768291128, de 09:50:49 a 10:00:12 UTC (9m23s) |
| Estado no commit | `entrega-homologacao`: success |
| Ambiente | homologação, `https://orcabeto-homologacao.vercel.app` |
| Estratégia | publicação direta (recreate) pela CLI da Vercel, como em `cd-config.md` |

## Antes da publicação

Os resultados de build e testes (`construction/build-and-test/test-results.md`) foram a base para publicar: `npm run verify` verde no CI com 4.147 testes de unidade e integração, 87,79% de cobertura de linhas e 177 de 177 testes de ponta a ponta, e depois o `ci` verde no próprio PR #22 (execução 49727281767).

## Passos

| Job | Início → fim (UTC) | Resultado | Observação |
| --- | --- | --- | --- |
| migrar | 09:50:54 → 09:51:13 | success | projeto ativo; conferência do Auth passou; `supabase db push` sem migração pendente (a intenção não tem migração) |
| publicar | 09:51:17 → 09:52:20 | success | `vercel deploy` com ambiente explícito; nenhuma variável nova |
| semear | 09:51:18 → 09:51:46 | success | conta de teste fixa semeada de novo |
| conferir | 09:52:24 → 10:00:12 | success | detalhes em `smoke-test-results.md` e `health-check-report.md` |

## Publicações da intenção em homologação

| Pull request | Unidades | Execução | Resultado |
| --- | --- | --- | --- |
| #19 | U1, a fatia fina | 2026-12-15 | verde |
| #20 | U2 | 2026-12-15 | verde |
| #21 | U3 e U5 | 49675338296, 2026-12-15 | verde |
| #22 | U4 | 49768291128, 2026-12-16 | verde |

## Modelos de email do Auth (Q2 A)

Você rodou `scripts/apply-auth-config.mjs` em homologação depois do merge (mensagem ce1eaf35), com o seu token, que não ficou no repositório nem neste registro. Depois conferiu os emails e disse que estão funcionando (mensagem 3fb54493). Em produção, o mesmo script roda logo depois da promoção, com o ref de produção e `APP_ORIGIN='https://orcabeto.vercel.app'`.

## Banco de dados

Nenhuma migração nesta intenção. Não há registro de migração para esta publicação.

## Volta atrás

Não foi preciso. O roteiro está em `operation/deployment-pipeline/rollback-runbook.md`: voltar o código pela Vercel e, se for o caso, reaplicar os modelos antigos dos emails.

## O que falta antes da produção

1. Conferir à mão a versão nova pela seção "Intenção 261214" de `docs/operacao/liberacao.md`.
2. Fazer a rodada com pelo menos 5 pessoas testando em homologação.
3. Deixar pronta a infraestrutura de produção e o resto da lista de `liberacao.md` (inclusive o backup do dia, porque a promoção leva migrações de intenções anteriores).
4. Merge de `develop` em `main` (seu), depois os modelos do Auth em produção.
