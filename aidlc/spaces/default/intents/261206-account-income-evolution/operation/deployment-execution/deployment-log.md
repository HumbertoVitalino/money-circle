# Registro da Entrega — Intenção 261206

**Entradas:**
- `deployment-execution-questions.md` (Q1: A).
- `operation/deployment-pipeline/cd-config.md`, `deployment-strategy.md` e `rollback-runbook.md`.
- `operation/environment-provisioning/environment-inventory.md`.
- `construction/build-and-test/test-results.md`.
- As execuções do `deliver.yml` no GitHub.

## Entregas desta intenção em homologação

Cada fatia entrou em `develop` por pull request, com o seu merge, e o `deliver.yml` publicou em homologação logo depois.

| Entrega | Pull request | Commit em `develop` | Execução do `deliver.yml` | Resultado |
|---|---|---|---|---|
| Fatia 1: a fatia fina (U1) | #6 | `4e26e73` | 47732801515, 2026-12-07 | success |
| Fatia 1: U2 e U3 | #7 | `58983e9` | 47891664183, 2026-12-07 | success |
| Fatia 1: U4 (fim da fatia 1) | #8 | `03d7278` | 48179082167, 2026-12-08 | success |
| Ajustes de homologação | #9 | `0aa9a57` | 48210907275, 2026-12-09 | success |
| Fatia 2: U5 | #11 | `a4f6bfd` | 48422106249, 2026-12-09 | success |
| Cartão escuro e emails em coral | #10 | `f5929af` | 48428427639, 2026-12-09 | success |
| Intenção 261209 (usabilidade) | #12 | `b865b20` | 48537152466, 2026-12-10 | success |
| Fatia 3: U6 | #13 | `b7e9600` | 48574504189, 2026-12-10 | success |
| **Fatia 4: U7** | **#14** | **`4fcbd58`** | **48803824985, 2026-12-11 14:34** | **success** |

Nove entregas seguidas em homologação, todas verdes, sem nenhuma volta atrás. A tabela seguinte detalha a última, que fecha a intenção.

## A entrega da fatia 4 (execução 48803824985)

| Parte | Início (UTC) | Fim | Passos | Resultado |
|---|---|---|---|---|
| `migrar` | 14:34:37 | 14:34:57 | Projeto ativo; conferência do Auth; `supabase db push` aplicou `20261211023306_u7_benefits.sql` | success |
| `semear` | 14:35:02 | 14:35:36 | Semente da conta de teste: cartão, caixinhas e o "VR (referência)"; aceite da política 2026-12-v2 | success |
| `publicar` | 14:35:01 | 14:36:18 | `vercel build` e `deploy --environment=preview`; `orcabeto-homologacao.vercel.app` aponta para a publicação nova | success |
| `conferir` | 14:36:22 | 14:45:32 | 9 conferências (`smoke-test-results.md`) | success; status `entrega-homologacao` = success |

- **Duração total:** 11 minutos.
- **Migração:** uma só nesta entrega, aplicada em menos de 1 segundo. O banco de homologação passou a ter as 22 migrações da intenção e das anteriores.
- **Volta atrás:** não foi necessária.

## Produção

**Não executada.** A produção ainda não existe (Environment Provisioning, Q1: A). A promoção fica com você:

1. Demonstração da fatia 4 em homologação e revisão da política 2026-12-v2.
2. Criação da produção pelo `docs/operacao/producao.md`.
3. A lista do **PR #15** (`develop` → `main`), aberto como rascunho (Q1: A). O corpo dele traz a lista de `liberacao.md`, e o CI roda contra `main`.
4. Você tira o PR do rascunho e faz o merge. O `deliver.yml` publica em `orcabeto.vercel.app`, e depois vem "Apontar o domínio".

## Commits fora de `develop`

O roteiro da produção (`5cb45ae`) e os registros da etapa Environment Provisioning (`aa4c90e`) foram para a branch depois do merge do PR #14. Eles vão para `develop` num pull request novo, junto com os registros das próximas etapas desta intenção.
