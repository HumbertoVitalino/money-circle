# Configuração da Entrega — Intenção 261206

**Entradas:**
- `deployment-pipeline-questions.md` (Q1: A; Q2: A).
- `construction/ci-pipeline/ci-config.md` e `quality-gates.md`.
- `construction/<unidade>/infrastructure-design/cicd-pipeline.md` e `infrastructure-specification.md` de U1 a U7.
- `.github/workflows/deliver.yml`, `docs/operacao/liberacao.md`, `volta-atras.md` e `ambientes.md`.

A entrega foi criada na intenção 261127 e continua adequada. Esta etapa não muda o `deliver.yml`. Ela registra o que as unidades acrescentaram e o caminho da primeira publicação de produção.

## O fluxo `deliver.yml`

| Parte | Job | Homologação (`develop`) | Produção (`main`) | Se falhar |
|---|---|---|---|---|
| 5. Migrar | `migrar` | Confere o projeto ativo e a configuração do Auth; `supabase db push` | O mesmo, no projeto de produção | Para tudo; a publicação anterior continua no ar |
| 5b. Semear | `semear` | Semente de referência da conta de teste: cartão, caixinhas, VR e o aceite da política 2026-12-v2 | Não roda | `entrega-homologacao` fica vermelha |
| 6. Publicar | `publicar` | Vercel pela CLI, `--environment=preview`, com o endereço fixo `orcabeto-homologacao.vercel.app` apontado para a publicação | Vercel pela CLI, `--environment=production`, que recebe os domínios de produção do projeto: `orcabeto.vercel.app` e, depois da Q1, `orcabeto.com.br` | O banco já migrou; a migração funciona com o código anterior |
| 7. Conferir | `conferir`, sempre sobre o `APP_ORIGIN` | Saúde, email, `/api/saude/config`, textos legais, retorno do Google, Google do ambiente, ponta a ponta da conta de teste e Lighthouse | Saúde, email, `/api/saude/config`, textos legais, retorno do Google e Google do ambiente | Grava o status `entrega-homologacao` ou `entrega-producao` em vermelho |

- **Gatilho:** push em `develop` ou `main`, que só acontece por merge de pull request, porque as duas branches são protegidas.
- **Uma execução por ambiente de cada vez** (`concurrency`, sem cancelar a anterior).
- **Saída de emergência (U7):** o `workflow_dispatch` publica pulando a conferência do Auth, com um motivo obrigatório que fica no resumo da execução.
- **Segredos:** cada ambiente do GitHub libera os seus segredos só para a sua branch.

## O que esta intenção acrescentou

| Unidade | Mudança na entrega |
|---|---|
| U1 | A migração da renda da pessoa (a exceção declarada no `team.md`: troca direta, numa entrega só) |
| U4 | O job `semear` e o Lighthouse do painel no `conferir` |
| U5 | O cartão de referência no `semear` e o Lighthouse da fatura no `conferir` |
| U6 | As caixinhas de referência no `semear` e a tela Investimentos no ponta a ponta |
| U7 | O VR de referência e o aceite da política 2026-12-v2 no `semear`, a tela VR/VA no ponta a ponta e a saída de emergência |

## Matriz de promoção

| De → para | Portão automático | Portão humano |
|---|---|---|
| branch curta → `develop` | `ci` verde (os 11 portões de `quality-gates.md`) | O seu merge |
| `develop` → homologação | O `deliver.yml` roda sozinho; `entrega-homologacao` registra o resultado | Nenhum |
| `develop` → `main` | `ci` e `entrega-homologacao` verdes no último commit de `develop` | O seu merge, depois da lista de `liberacao.md` |
| `main` → produção | O `deliver.yml` roda sozinho; `entrega-producao` registra o resultado | — |
| produção → `orcabeto.com.br` (só na primeira vez, Q1) | `entrega-producao` verde | Você confere "Logo depois do merge" e aponta o domínio |

## Feature flags

Nenhuma. A Vercel troca a publicação inteira de uma vez, e esta intenção vai para produção com as quatro fatias juntas (Ideação D-07, D-21). Uma funcionalidade com defeito volta junto com o código, pela volta atrás.
