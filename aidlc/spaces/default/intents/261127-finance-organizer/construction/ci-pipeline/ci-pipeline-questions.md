# Perguntas — CI Pipeline

**Entradas:**
- `construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md` e as respostas Q1–Q3 de `infrastructure-design-questions.md`.
- Os fluxos que já existem: `.github/workflows/ci.yml`, `deliver.yml` e `auth-config.yml`.
- `construction/build-and-test/build-and-test-summary.md` e `test-results.md`.
- `code-summary.md` das sete unidades.

**O que já está decidido e não volta a ser perguntado:**
- **Ferramenta:** GitHub Actions, com o Supabase local no próprio job (Q1 da U1).
- **Branches:** feature → `develop` → `main`, as duas protegidas (`team.md`).
- **Portões no pull request:** `npm run verify` (tipos, lint, formatação, unidade, integração, ponta a ponta e o piso de 80% de linhas), varredura de segredos com o gitleaks e as variáveis privadas fora do pacote do navegador.
- **Artefatos:** não há registro de artefatos. A Vercel compila e publica pela CLI, dentro do `deliver.yml`.

**O que o Build and Test e a leitura do repositório mostraram:**
- **O CI nunca rodou no GitHub.** No GitHub existem `main` (só o commit inicial) e a branch desta feature, que está 2 commits atrás da sua cópia local. `develop` existe só na sua máquina.
- **Nenhuma branch está protegida.** O GitHub responde "Branch not protected" para `main`. O repositório é privado. No plano gratuito do GitHub, a proteção de branches só existe em repositórios públicos; em repositórios privados, ela exige o GitHub Pro ou um plano de equipe.
- **Formatação:** o Build and Test achou 39 arquivos fora do Prettier, e esta máquina converte as quebras de linha para CRLF no checkout. Não há `.gitattributes`.
- **Dependências:** o `npm audit` aponta 4 vulnerabilidades moderadas, todas em dependências de desenvolvimento. Hoje o CI não confere vulnerabilidades.

---

## Q1. [Operação] Como proteger `develop` e `main` num repositório privado

O `team.md` diz que as duas são protegidas e que o CI faz o papel de revisão, porque o projeto é solo. Sem a proteção, um push direto ou um merge com o CI vermelho passa sem nada impedir.

A. Manter o repositório privado e assinar o GitHub Pro; depois eu configuro a proteção pelo `gh`: `develop` exige o `ci`, `main` exige o `ci` e o `entrega-homologacao`, e as duas proíbem push direto (recomendado: segue o `team.md` como está e não expõe o código)
B. Tornar o repositório público e configurar a mesma proteção pelo `gh`. Não há segredo no repositório, e o gitleaks confere cada pull request, mas o código e o histórico ficam visíveis para qualquer pessoa
C. Manter privado e sem proteção imposta: o CI roda em todo pull request e mostra o resultado, e você só faz merge com tudo verde, por disciplina. O `team.md` passa a não descrever a realidade até a proteção existir
D. A conta já tem o Pro ou um plano de equipe; configure a proteção agora
X. Other (please specify)

[Answer]: B

## Q2. [Segurança] Conferência de vulnerabilidades nas dependências

A. `npm audit --omit=dev --audit-level=high` no `ci.yml`, bloqueando o merge. Confere só as dependências que vão para produção e só as falhas altas ou críticas; as 4 moderadas de hoje, de desenvolvimento, não bloqueiam (recomendado: protege o que chega às pessoas sem travar o trabalho por ferramentas locais)
B. O mesmo comando, mas só como aviso no resultado do CI, sem bloquear
C. Nenhuma conferência de dependências no CI
X. Other (please specify)

[Answer]: A

## Q3. [Operação] Quebras de linha

A. Criar um `.gitattributes` com `* text=auto eol=lf`, para todo checkout trazer LF, como o Prettier exige (recomendado: evita que a etapa de formatação falhe depois de um checkout no Windows)
B. Não criar; continuar dependendo da configuração de cada máquina
X. Other (please specify)

[Answer]: A

## Q4. [Operação] Relatórios quando o CI falha

Quando o `ci.yml` falha, hoje só sobra o log. O relatório do Playwright traz capturas de tela e traços de cada teste que falhou.

A. Guardar o relatório do Playwright e o de cobertura como artefatos do GitHub Actions por 7 dias, só quando o job falha. Eles só têm dados de teste, mas ficam fora do Brasil, nos servidores do GitHub (recomendado: dá para entender a falha sem rodar tudo de novo na sua máquina)
B. Não guardar nada além do log
X. Other (please specify)

[Answer]: A

## Q5. [Operação] A primeira execução de verdade do CI

O CI só roda num pull request para `develop` ou `main`, e `develop` ainda não existe no GitHub. O trabalho da U7 e do Build and Test ainda não foi commitado.

A. Faço agora:
   1. commit do trabalho pendente nesta branch;
   2. push;
   3. criar `develop` no GitHub a partir de `main`;
   4. abrir o pull request desta branch para `develop`;
   5. acompanhar o CI até o fim e trazer o resultado para esta etapa.

   Os arquivos `scripts/seed-demo.mjs`, `Orçabeto.zip` e `.claude/settings.json.graphify-bak` ficam de fora (recomendado: prova NFR11.4 de verdade antes de fechar a Construção)
B. Deixo tudo pronto, com o passo a passo em `ci-config.md`, e você faz o commit, o push e o pull request quando quiser
X. Other (please specify)

[Answer]: A
