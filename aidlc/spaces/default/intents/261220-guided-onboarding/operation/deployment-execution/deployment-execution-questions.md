# Perguntas: publicar os primeiros passos guiados em homologação

Conferências antes da publicação, feitas agora:

- **Homologação no ar:** `https://orcabeto-homologacao.vercel.app/api/saude` respondeu 200.
- **Última entrega:** a publicação do PR #24 em `develop` (`2bef0af`, 2026-12-16) terminou verde no `deliver.yml`.
- **Branch:** `feature/guided-onboarding` está sobre o `develop` atual (`2bef0af`), sem nada novo em `develop` para trazer. Ela tem 4 commits locais e ainda não foi enviada ao GitHub. Não há pull request aberto para ela.
- **Migração:** `20261220182135_onboarding_first_steps.sql` só expande e não pede passo à mão (`cd-config.md`). Os testes dela (do zero e sobre dados que já existem, em `tests/integration/onboarding/`) passaram na geração de código. O Build and Test deixou a rodada completa de integração, ponta a ponta e cobertura para o `ci` do pull request, porque a máquina ficou sem memória.
- **Produção:** fora desta etapa. Ela só recebe esta intenção depois do teste com as 3 duplas e da lista de `liberacao.md`, com o seu merge de `develop` em `main` (`deployment-strategy.md`).

## Q1. [Entrega] Como levar a branch até homologação

Publicar em homologação é o merge em `develop`, e o merge é sempre seu. O que fica para mim é preparar e acompanhar.

A. Agora: eu envio a branch ao GitHub e abro o pull request para `develop`, com a descrição e a lista de conferência. Acompanho o `ci`, que leva cerca de 45 minutos, e corrijo na branch se algo falhar. Com o `ci` verde, você faz o merge. Depois eu acompanho o `deliver.yml` até a `entrega-homologacao` e registro o resultado. (Recomendada)
B. Antes de enviar, rodar o `npm run verify` completo nesta máquina (cerca de 50 minutos; da última vez, a integração foi interrompida por falta de memória). Só depois enviar e abrir o pull request, como em A.
C. Não enviar agora. Esta etapa registra que a publicação está pronta para ser feita, e você envia e abre o pull request quando quiser.
X. Other (please specify)

[Answer]: A

## Q2. [Entrega] O que entra no pull request

Além dos 4 commits desta intenção, há mudanças locais que não são dela: `.claude/CLAUDE.md`, `.claude/settings.json`, os registros de auditoria de outras intenções (261209, 261211, 261213, 261215), o estado e o resumo do código de 261215, e arquivos soltos (`.ux-review/`, `AGENTS.md`, `melhorias.txt`, `scripts/seed-demo.mjs`, `Orçabeto.zip`, uma imagem).

A. Só esta intenção: os 4 commits e mais um commit `chore(aidlc)` com os registros de Deployment Pipeline e Deployment Execution. As outras mudanças locais ficam de fora, como estão. (Recomendada)
B. Esta intenção e também os registros pendentes das outras intenções (auditoria, estado e resumo de 261215), num commit `chore(aidlc)` à parte. `.claude/`, os arquivos soltos e o zip ficam de fora.
X. Other (please specify)

[Answer]: A
