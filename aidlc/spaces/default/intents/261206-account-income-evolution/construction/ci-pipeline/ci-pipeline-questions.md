# Perguntas — CI Pipeline (intenção 261206)

**Entradas:**
- Os fluxos que já existem: `.github/workflows/ci.yml`, `deliver.yml` e `auth-config.yml`.
- `construction/build-and-test/build-and-test-summary.md` e `test-results.md`.
- O `code-summary.md` e o `infrastructure-design/cicd-pipeline.md` das sete unidades.
- A proteção das branches no GitHub, conferida pelo `gh` em 2026-12-11.

**O que já está decidido e não volta a ser perguntado:**
- **Ferramenta:** GitHub Actions, com o Supabase local no próprio job (intenção 261127).
- **Branches:** feature → `develop` → `main`.
  - As duas estão protegidas, inclusive para administradores (conferido em 2026-12-11).
  - `develop` exige o `ci`; `main` exige o `ci` e o `entrega-homologacao`.
- **Portões no pull request:**
  - `npm audit --omit=dev --audit-level=high`;
  - o `npm run verify`, com as 6 etapas: tipos, lint, formatação, unidade e integração com o piso de 80% de linhas, ponta a ponta e Lighthouse;
  - o gitleaks;
  - as variáveis privadas fora do pacote do navegador.
- **Artefatos:** não há registro de artefatos. A Vercel compila e publica pela CLI, dentro do `deliver.yml`.

**O que esta intenção já mudou no CI, dentro das unidades:**
- **U4 e U5:** o `verify` ganhou a etapa do Lighthouse (painel e fatura).
- **U5 (PR #11):** a unidade e a integração passaram a rodar numa execução só, com cobertura, para caber nos 45 minutos do job.
- **U2, U5, U6 e U7:** o `.gitleaksignore` ganhou linhas para UUIDs inventados nos testes.
- **U4 a U7:** o `deliver.yml` ganhou a semente de referência e as conferências em homologação.

**O que o Build and Test e o histórico do CI mostraram:**
- **Duração dos últimos pull requests verdes:** 30 min (fatia 4), 26 min (fatia 3), 35 min (fatia 2) e 33 min (cartão escuro). O limite do job é 45 min, então a folga ficou entre 10 e 19 min. Cada fatia acrescentou de 2 a 4 min.
- **Detector de segredos:** em quatro das sete unidades, o gitleaks parou o CI por causa de uma constante de teste chamada `KEY` com um UUID inventado. Cada vez, a saída foi revisar à mão e acrescentar o "fingerprint" ao `.gitleaksignore`, num commit à parte.

---

## Q1. [Operação] O tempo do job do CI

O job leva cerca de 30 minutos e o limite é 45. Se a próxima intenção acrescentar tanto quanto esta, a folga acaba em 3 ou 4 fatias.

A. Manter o job como está e registrar em `quality-gates.md` um sinal de revisão: quando um pull request verde passar de 38 minutos, dividir o job. Nada muda agora (recomendado: hoje há folga, e dividir custa um segundo Supabase local por execução)
B. Dividir agora em dois jobs paralelos: um com unidade e integração com cobertura, outro com ponta a ponta e Lighthouse. Um job final chamado `ci` junta os dois, para a proteção das branches continuar igual
C. Subir o limite do job para 60 minutos e não dividir
X. Other (please specify)

[Answer]: A

## Q2. [Segurança] Os UUIDs inventados que o gitleaks acusa nos testes

A regra `generic-api-key` do gitleaks acusa qualquer variável com "key" no nome que receba um valor parecido com uma chave. Nos testes, a chave de idempotência é um UUID inventado.

A. Criar um `.gitleaks.toml` que estende a configuração padrão e libera só valores no formato UUID, só em arquivos de teste (`*.test.ts`, `*.test.tsx`, `*.spec.ts`, `tests/`, `e2e/`). As linhas antigas do `.gitleaksignore` ficam como estão. Qualquer outro valor continua sendo acusado, inclusive nos testes (recomendado: acaba com os commits de "ignore" em toda unidade, e um UUID não é segredo)
B. Continuar como está: revisar cada caso à mão e acrescentar o "fingerprint" ao `.gitleaksignore`
C. Renomear as constantes dos testes (por exemplo `IDEMPOTENCY` em vez de `KEY`) e manter a regra como está
X. Other (please specify)

[Answer]: A
