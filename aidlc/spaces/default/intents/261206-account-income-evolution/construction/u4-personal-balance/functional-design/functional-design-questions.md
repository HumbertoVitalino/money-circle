# Perguntas — Desenho Funcional de U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U4) e `unit-of-work-story-map.md`: US1.4, US3.1 a US3.5 e a parte de U4 em US7.1 e US7.2;
- `inception/user-stories/stories.md`: AC1.4.1 a AC1.4.7, AC3.1.1 a AC3.1.6, AC3.2.1 a AC3.2.3, AC3.3.1 a AC3.3.6, AC3.4.1 a AC3.4.4, AC3.5.1 a AC3.5.3, AC7.1.1 a AC7.1.4 e AC7.2.1;
- `inception/requirements-analysis/requirements.md`: FR2, FR3, FR4.3, FR7, FR8, FR9, FR17, NFR1, NFR3, NFR6, NFR7, NFR9 e as premissas da Divisão em espera, do organizador com um só membro e do patrimônio não negativo;
- `inception/domain-design/decisions.md`: ADR-012 e ADR-016; `components.md`: PersonalBalance e MonthlyOverview;
- `inception/refined-mockups/mockups.md`: R1, R2, R3, R6, R7 e R8;
- `inception/contract-design/contract-summary.md`: contratos 1, 2, 3, 4, 5, 10 e 15;
- `inception/delivery-planning/bolt-plan.md`: B4 (teste de desempenho antes das telas);
- a decisão de 2026-12-07 em U3 (`code-generation/code-summary.md`, desvio 1): a função restrita para as somas de `getMyShareInputs` entra em U4;
- o código de hoje: `MonthlyOverviewPortV1` (entradas menos gastos), `MonthNav` (não passa do mês atual), `HomeScreen` em `inicio/`, `SummaryScreen` em `resumo/`, `PolicyAcceptance` e as ações de confirmação de U3.

## Já definido (não perguntado de novo)

- **Fórmula do saldo.** Saldo final = saldo anterior + entradas − minha parte nas saídas − aplicações + resgates. Em U4, aplicações e resgates valem zero (FR7.1; contrato 5).
- **Início do saldo.** O saldo começa no mês em que o patrimônio é informado pela primeira vez, e o saldo anterior desse mês é o patrimônio. Os meses anteriores mostram "Seu saldo começa em [mês]" e nunca R$ 0,00 (FR2.2; AC1.4.4; R1). Mudar o valor do patrimônio não muda o mês de início (R3).
- **Patrimônio.** Zero ou mais, nunca negativo (FR2.1; AC1.4.5, AC1.4.7).
- **Minha parte.** Pessoal 100%; Dividida pela cota da Divisão do mês (ou congelada); Só minha e Só de [nome] confirmado 100% para quem é o gasto; aguardando, recusado ou de outra pessoa conta zero (FR7.3; ADR-012). Com um só membro ativo, Dividida conta 100% (premissa).
- **Divisão em espera.** A cota dos Divididos daquele organizador não entra no mês, e o mês sai "parcial" com o motivo (premissa; AC3.1.6).
- **Recálculo.** O saldo é calculado na leitura, então qualquer mudança aparece na próxima abertura (FR7.5; NFR9; ADR-012). Se o teste de desempenho do ADR-012 passar do critério, entra o resumo guardado por mês, sem mudar a porta (B4).
- **Somas exatas.** A cota de cada organizador vem da Divisão, já em centavos. Ela é distribuída pelos gastos e pelas categorias pelo maior resto, para que as linhas por organizador, por categoria e da lista somem exatamente a minha parte nas saídas do topo (FR8.3; NFR3).
- **Meses.** O painel navega como o `MonthNav` de hoje: do mês atual para trás, sem meses futuros.
- **Boas-vindas.** Aparecem depois do aceite quando a pessoa não tem fonte nem patrimônio e nunca escolheu "Fazer depois"; a marca fica no Account (FR3; R2; `unit-of-work.md`).
- **Topo do organizador.** Total de saídas sem aguardando e recusados, e a minha parte, que vem do PersonalBalance; no Pessoal, só o total (FR4.3, FR9; contrato 4).
- **Exclusão de conta.** O PersonalBalance apaga o patrimônio e a marca "Fazer depois" sai com o perfil (contrato 15; ADR-018). O que esperava a pessoa que sai já é recusado por U3.
- **Desempenho de `getMyShareInputs`.** Uma função restrita soma os gastos da pessoa sem a checagem de RLS linha a linha, no padrão de `private.split_expense_total` (decisão de 2026-12-07 em U3).

---

## Q1. [Regra] Mês depois de um mês "parcial"

Quando a Divisão da "Casa" espera em dezembro, a cota de Rafa nos Divididos de dezembro não entra. O saldo final de dezembro fica maior do que será quando a Divisão sair, e ele vira o saldo anterior de janeiro.

A. Janeiro e os meses seguintes também aparecem "parcial", com o motivo "O saldo anterior ainda não conta a sua cota de dezembro na Casa" (recomendado: nenhum saldo que ainda vai mudar aparece como definitivo, NFR9)
B. Só o mês da espera aparece "parcial"; janeiro aparece normal
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Categorias com o mesmo nome em organizadores diferentes

Cada organizador tem as próprias categorias. AC3.3.3 pede que "Mercado" do Pessoal e "Mercado" da "Casa" apareçam juntas em "Gastos por categoria".

A. Junta as categorias com o mesmo nome, sem diferenciar maiúsculas, minúsculas e acentos ("Mercado" e "mercado" viram uma linha) (recomendado: atende AC3.3.3 e não separa por um detalhe de digitação)
B. Junta só as categorias com o nome exatamente igual
X. Other (please specify)

[Answer]: A

## Q3. [Tela] Quais gastos aparecem em "Gastos do mês" (painel e R6)

A lista do painel mostra os 5 mais recentes e R6 mostra todos, cada um com organizador, categoria e o valor que conta para a pessoa.

A. Todos os gastos dos meus organizadores no mês. Os que contam zero para mim (de outra pessoa, aguardando ou recusados) aparecem com a marca em texto ("Só da Ana", "aguardando sua confirmação", "recusado por Ana") e sem valor descontado (recomendado: é a mesma regra que R6 já usa para aguardando e recusados, e a pessoa vê tudo o que aconteceu nos organizadores dela)
B. Só os gastos que contam para mim, mais os aguardando e recusados que me envolvem
X. Other (please specify)

[Answer]: A

## Q4. [Tela] Divisões esperando em Pendências

FR8.6 põe nas Pendências os organizadores cuja Divisão espera renda. A espera pode ser por falta de algo meu (minha renda ou meu consentimento) ou de outro membro.

A. Pendências mostra só as esperas em que falta algo meu, e leva ao que resolver (rendimentos do Perfil ou Divisão). Quando falta algo de outro membro, o painel mostra só o aviso de "parcial" no saldo (recomendado: Pendências é o que depende de mim, US3.4)
B. Pendências mostra todas as esperas dos meus organizadores, dizendo quem falta e o quê
X. Other (please specify)

[Answer]: A

---

## Perguntas de seguimento

## Q5. [Regra] Meses passados de um organizador de que a pessoa saiu

Achado ao montar a regra da minha parte: hoje a leitura dos gastos só enxerga os organizadores em que a pessoa é membro ativo. Se Ana sai da "Casa" em março, os gastos da "Casa" de dezembro a fevereiro sumiriam do saldo dela, e o saldo desses meses mudaria sem ela ter mudado nada.

A. Os meses em que a pessoa foi membro continuam contando, até o mês da saída: a cota dos Divididos vem da Divisão congelada na saída, e os gastos que eram dela (Só minha, Só de [nome] confirmado) contam 100%. Depois da saída, nada mais conta. Um organizador apagado sai do saldo inteiro, porque os gastos dele deixam de existir (recomendado: o saldo de um mês passado não muda só porque a pessoa saiu, e nenhum gasto novo do organizador chega a ela)
B. Ao sair, o organizador sai do saldo inteiro, também nos meses passados
X. Other (please specify)

[Answer]: A
