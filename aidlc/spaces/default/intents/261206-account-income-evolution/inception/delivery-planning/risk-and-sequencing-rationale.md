# Por que esta ordem, e os riscos

**Entradas:**
- `inception/units-generation/unit-of-work-dependency.md` (unit-of-work-dependency), o grafo, e `unit-of-work.md` (unit-of-work), os tamanhos;
- `inception/requirements-analysis/requirements.md` (requirements);
- `inception/domain-design/components.md` (components), com o ADR-012 (critério de desempenho);
- `inception/contract-design/contract-summary.md` (contract-summary), com as perguntas em aberto;
- `ideation/scope-definition/scope-document.md`, com a ordem das fatias;
- `inception/practices-discovery/team-practices.md` (team-practices);
- respostas Q1 a Q4 de `delivery-planning-questions.md`.

Um **Bolt** é uma passada de construção sobre uma unidade de trabalho que termina em algo funcionando.

## Como a ordem foi escolhida

São três critérios, aplicados nesta ordem:

1. **Fatia fina primeiro** (*walking skeleton*, Cockburn). O primeiro Bolt é a menor parte que liga banco, servidor, tela e publicação no produto que já existe. A regra é da equipe (`team.md`). U1 é a única unidade sem dependência e a base de todas.
2. **A ordem das fatias que você escolheu** na Definição de Escopo (Q2, Q3): núcleo, cartão compartilhado, investimentos e VR/VA. É uma escolha de valor: cada fatia vai para homologação e passa a ser usada.
3. **Dentro da única escolha livre (U2 ou U3), continuidade e valor** (Q1). U2 fecha a lacuna aceita da fatia fina, que é não poder ajustar um mês. Ela é menor e continua no código do PersonalIncome criado em U1. O critério "risco primeiro" (Boehm) apontaria U3. Ele foi pesado e deixado de lado porque os riscos de U3 já são tratados pelos testes de integração da própria unidade, e U3 continua antes de U4 de qualquer jeito.

**Sem modelo de pontuação.** Não usamos WSJF (do inglês "o trabalho mais curto e mais pesado primeiro", de Reinertsen e do SAFe), que divide valor, urgência e redução de risco pelo tamanho. O grafo e as fatias já fixam seis das sete posições, e pontuar uma única escolha não acrescentaria nada.

## Conferência com o grafo

| Bolt | Unidade | Depende de | Já feitas antes? |
|---|---|---|---|
| B1 | U1 | — | Sim |
| B2 | U2 | U1 | Sim |
| B3 | U3 | U1 | Sim |
| B4 | U4 | U2, U3 | Sim |
| B5 | U5 | U3, U4 | Sim |
| B6 | U6 | U4 | Sim |
| B7 | U7 | U3, U4 | Sim |

A ordem é uma das ordens válidas do grafo. Nenhuma unidade vem antes de algo de que depende, então não há desvio a justificar.

U5, U6 e U7 poderiam vir em qualquer ordem entre si pelo grafo. A ordem 5, 6, 7 vem das fatias (critério 2).

## Riscos tratados cedo (Q4)

Você marcou os quatro riscos. Cada um tem o seu momento no plano:

| Risco | Onde e quando é tratado | Como |
|---|---|---|
| A. Desempenho do saldo calculado na hora (ADR-012) | B4, logo depois da porta do PersonalBalance, antes das telas | Teste com 36 meses e 3 organizadores. Acima de 3 s no 4G ou 1 s de servidor, entra o resumo guardado por mês antes do painel |
| B. A migração de U1 descarta rendas e receitas | B1, antes do merge do PR 1 | Teste de integração da migração sobre dados de demonstração. Depois do merge, conferência em homologação |
| C. Privacidade da fatura (FR12.2) | B5, logo depois da `app.card_invoice`, antes das telas | Teste de integração do que a fatura nunca devolve, do invariante do total e dos cinco papéis |
| D. Regra da parte da convidada (FR13.4) | B5, no desenho funcional, antes de qualquer código de fatura | Fechar a regra e o mês da compra em organizador que a pessoa deixou (contratos 2, 6 e 13) |

## Registro de riscos

| Risco | Chance | Impacto | O que fazemos | Bolt |
|---|---|---|---|---|
| O saldo calculado na hora passa de 3 s com histórico longo (NFR1) | Média | Alto | Medir primeiro em B4. A porta já admite um resumo guardado por mês sem mudar de forma | B4 |
| A migração única apaga algo que deveria ficar ou quebra a primeira entrega | Baixa | Crítico | Teste da migração sobre dados existentes. O ponta a ponta da primeira entrega continua no CI e na conferência de homologação | B1 |
| A fatura mostra detalhe do Pessoal da outra pessoa | Baixa | Crítico | Função restrita com `never_returns` testado por papel antes das telas | B5 |
| A regra FR13.4 muda o contrato da fatura depois do código | Média | Médio | Fechar no desenho funcional antes do código | B5 |
| U4 e U5 são grandes (XL) e demoram mais do que os outros | Alta | Médio | Ordem de camadas fixa e testes por camada. A conferência de cada unidade aponta cedo o que atrasar | B4, B5 |
| O escopo é grande para uma frente só, e a produção espera a fatia 4 | Alta | Médio | Cada fatia é publicada e usada em homologação. Os preparativos de produção correm durante as fatias 3 e 4 | Todos |
| Dois Bolts mexem nos mesmos arquivos (registro rápido, domínio do saldo, teste de ordem de `AccountDeleted`) | Alta | Baixo | Os Bolts rodam um de cada vez, então não há conflito de merge entre eles | B5, B7 |
| A marca da transação do `app.end_membership` falha com vários vínculos na mesma exclusão de conta | Baixa | Alto | Uma marca por vínculo e o teste com dois vínculos encerrados na mesma transação | B1 |
| Os textos legais novos travam a conferência de homologação | Alta | Baixo | Aceitar a versão nova com a conta de teste logo depois do merge do PR 5 | B7 |
| A revisão jurídica ou a tela de consentimento do Google demoram e seguram a produção | Média | Médio | Começar assim que os textos de U7 ficarem prontos (Q3). O login por email continua funcionando sem o Google | B7 |

## O que muda se algo der errado

- **A fatia fina não passa na conferência de homologação.** B2 não começa. Corrige-se na mesma branch, com um pull request novo em `develop`. As migrações já aplicadas só andam para a frente (`team.md`).
- **O teste de desempenho de B4 falha.** O resumo guardado por mês entra em B4, antes das telas, e não vira uma unidade nova.
- **A regra FR13.4 não fecha no desenho funcional de B5.** O Bolt para, e a pergunta volta para você antes de qualquer código de fatura.
