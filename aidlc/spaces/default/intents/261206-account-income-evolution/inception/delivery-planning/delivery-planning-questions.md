# Perguntas — Planejamento de Entrega

**Entradas:**
- `inception/units-generation/unit-of-work.md` e `unit-of-work-dependency.md`: U1 a U7 e o grafo;
- `inception/contract-design/contract-summary.md`: contratos e perguntas em aberto;
- `ideation/scope-definition/scope-document.md`: as quatro fatias e a produção só no fim;
- `team.md`: branches, fatia fina, testes e publicação;
- `aidlc/spaces/default/knowledge/aidlc-shared/operacao-e-entrega.md`.

Um **Bolt** é uma passada de construção sobre uma parte do trabalho que termina em algo funcionando: desenho funcional, código, testes e a sua conferência.

## Já definido (não perguntado de novo)

- **Primeiro a fatia fina.** U1 é o primeiro Bolt. Ele entra em `develop` num pull request próprio, é publicado em homologação e só vale depois da sua aprovação (`team.md`, Walking Skeleton).
- **Ordem das fatias.** Fatia 1 (U1 a U4), fatia 2 (U5), fatia 3 (U6) e fatia 4 (U7). Ela vem da Definição de Escopo (Q2, Q3) e do grafo. O grafo obriga U4 depois de U2 e U3, e U5, U6 e U7 depois de U4.
- **Sem modelo de pontuação.** O grafo e as fatias já fixam quase toda a ordem. A única escolha livre é entre U2 e U3 (Q1), e uma pontuação formal não acrescentaria nada.
- **Um Bolt de cada vez.** O projeto é solo, e a construção já está marcada como uma unidade por vez, com conferência no fim de cada uma.
- **Quem constrói.** Você com o agente desenvolvedor do AI-DLC em todos os Bolts. A Formação de Time não rodou nesta intenção.
- **Branches.** Uma branch curta por fatia, a partir de `develop`. Na fatia 1, U1 entra primeiro num pull request próprio, e U2 a U4 seguem na mesma branch num segundo pull request (`team.md`).
- **Produção.** Nada vai para produção antes do fim da fatia 4. A produção recebe tudo de `develop` de uma vez.

---

## Q1. [Entrega] Na fatia 1, depois de U1, qual vem primeiro: U2 (ajustes e entradas avulsas) ou U3 ("de quem é" e confirmação)?

Não há dependência entre as duas, e U4 precisa das duas.

A. U2 primeiro (recomendado: fecha logo a única lacuna aceita da fatia fina, que é não poder ajustar um mês; é menor (M) e continua no código do PersonalIncome que U1 acabou de criar)
B. U3 primeiro: enfrenta antes a parte de maior risco da fatia 1, a segurança da confirmação (privilégios e função restrita) e a migração de `split_mode` para `ownership`
X. Other (please specify)

[Answer]: A

## Q2. [Entrega] Qual o tamanho de cada Bolt?

A. Uma unidade por Bolt: sete Bolts, cada um com a sua conferência. Os pull requests seguem a regra das fatias: U1 sozinho, U2 a U4 juntos, U5, U6 e U7 (recomendado: casa com a conferência por unidade já marcada, e U4 e U5, que são grandes, ficam isolados)
B. Uma fatia por Bolt: quatro Bolts, com U1 ainda separado como fatia fina (então cinco)
X. Other (please specify)

[Answer]: A

## Q3. [Entrega] Quando fazer o que falta antes da produção?

O que falta: o projeto Supabase de produção, as variáveis e segredos de produção, o domínio na Vercel, o cliente Google de produção com a tela de consentimento publicada, a revisão dos textos legais (com o Brevo como operador), o backup e o DMARC.

A. As tarefas demoradas que dependem dos textos novos (revisão jurídica e publicação da tela de consentimento do Google) começam assim que os textos de U7 estiverem prontos. As outras (projeto, variáveis, domínio, backup, DMARC) são feitas durante a fatia 3, para que a produção não fique esperando depois da fatia 4 (recomendado)
B. Tudo depois da fatia 4, de uma vez
C. Tudo agora, em paralelo com a fatia 1
X. Other (please specify)

[Answer]: A

## Q4. [Entrega] O que mais preocupa você nesta construção, para tratar cedo? (pode escolher mais de uma)

A. O desempenho do saldo calculado na hora (ADR-012): medir com dados de 36 meses e 3 organizadores logo no começo de U4
B. A migração de U1, que descarta as rendas e as receitas: conferir em homologação com dados de demonstração antes do merge
C. A privacidade da fatura do cartão compartilhado (FR12.2): testar primeiro, em U5, o que a fatura nunca devolve
D. A regra em aberto da parte da convidada (FR13.4): fechar no desenho funcional de U5, antes de qualquer código de fatura
X. Other (please specify)

[Answer]: A, B, C, D

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Sete Bolts, um por unidade, um de cada vez (Q2):** U1 → U2 → U3 → U4 → U5 → U6 → U7. U2 vem antes de U3 (Q1). Cada Bolt termina na sua conferência.
- **Fatia fina.** U1 entra em `develop` num pull request próprio, é publicado em homologação e precisa da sua aprovação antes de U2.
- **Pull requests.** São cinco, seguindo as fatias: U1; U2 a U4; U5; U6; U7. Todos com o CI verde e merge commit.
- **Riscos tratados cedo (Q4):**
  - B, migração: em U1, conferida em homologação com dados de demonstração antes do merge;
  - A, desempenho: em U4, medido com 36 meses e 3 organizadores antes das telas;
  - C, privacidade da fatura: em U5, testada antes das telas;
  - D, parte da convidada: em U5, fechada no desenho funcional antes de qualquer código de fatura.
- **Antes da produção (Q3).** O projeto, as variáveis, o domínio, o backup e o DMARC são feitos durante a fatia 3. A revisão jurídica e a tela de consentimento do Google começam quando os textos de U7 ficarem prontos. A produção sai depois da fatia 4, com a lista de `docs/operacao/liberacao.md`.
- **Quem constrói.** Você com o agente desenvolvedor, em todos os Bolts.

- Looks correct
- Request changes

[Answer]: Looks correct
