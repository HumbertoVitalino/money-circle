# Unidades de Trabalho

**Entradas:**
- `inception/domain-design/components.md` (components): 14 componentes;
- `inception/domain-design/decisions.md` (decisions): ADR-011 a ADR-018;
- `inception/requirements-analysis/requirements.md` (requirements): FR1 a FR17 e NFR1 a NFR10;
- `inception/user-stories/stories.md` (stories): US1.1 a US7.2;
- `inception/refined-mockups/mockups.md` (R1 a R14) e `interaction-spec.md`;
- as respostas Q1 a Q3 de `units-generation-questions.md`, confirmadas no resumo;
- as práticas da equipe em `team.md`: fatia fina primeiro, uma branch por fatia e produção só no fim da fatia 4.

Uma unidade é um pedaço da mudança que passa sozinho pela Construção e termina funcionando junto com o que já existe. Todas as unidades são módulos do mesmo repositório, entram na mesma aplicação Next.js publicada na Vercel e usam o mesmo banco Supabase de cada ambiente. As dependências estão em `unit-of-work-dependency.md`, e o mapa de histórias está em `unit-of-work-story-map.md`.

## Unidades

| Unit ID | Directory | Nome | Fatia | Tipo | Complexidade | Componentes que muda |
|---|---|---|---|---|---|---|
| U1 | `u1-thin-slice` | Fatia fina: renda do perfil na Divisão | 1 | service | L | PersonalIncome (novo), IncomeSplit, Ledger, Categories, Database, UiKit, WebApp |
| U2 | `u2-personal-income` | Renda do mês e entradas só no Perfil | 1 | service | M | PersonalIncome, IncomeSplit, Ledger, UiKit, WebApp |
| U3 | `u3-expense-ownership` | "De quem é" e confirmação | 1 | service | L | Ledger, IncomeSplit, UiKit, WebApp |
| U4 | `u4-personal-balance` | Patrimônio, saldo, painel e Pendências | 1 | service | XL | PersonalBalance (novo), Account, MonthlyOverview, IncomeSplit, UiKit, WebApp |
| U5 | `u5-shared-cards` | Cartões compartilhados, fatura, pagamento e repasse | 2 | service | XL | Cards (novo), Account, Ledger, PersonalBalance, UiKit, WebApp |
| U6 | `u6-savings` | Caixinhas | 3 | service | M | Savings (novo), PersonalBalance, UiKit, WebApp |
| U7 | `u7-benefits` | VR/VA e textos legais novos | 4 | service | L | Benefits (novo), Ledger, Account, UiKit, WebApp |

Todas são `service`: cada uma leva regras, tabelas (com migração e RLS) e telas, e roda dentro da aplicação publicada. **Modelo de publicação:** compartilhado. Uma unidade não tem deploy próprio; ela entra no deploy único quando a branch da fatia vai para `develop`.

## Regras que valem para todas as unidades

- **Privacidade (US7.1, Q2):** toda tabela nova tem RLS ligada e forçada com o dono da linha. Cada unidade testa, na integração, que outra pessoa (membro do mesmo organizador ou não) não lê nem muda os dados dela.
- **Exclusão de conta (US7.2, Q2):** cada unidade que guarda dado da pessoa reage a `AccountDeleted`, apagando esses dados, e entra na ordem fixa do ADR-018. O registro de eventos e o `x-subscribers` de `AccountDeleted` em `src/platform/events/catalog.asyncapi.yaml` são atualizados junto, e o teste de ordem (`subscribersOf("AccountDeleted")`) cresce a cada unidade.
- **Dinheiro:** valores em centavos inteiros, nunca ponto flutuante (regras do projeto).
- **Migrações:** só para a frente. A única exceção declarada é a troca da renda por vínculo, em U1 (`team.md`, Deployment).
- **Regras repetidas em TypeScript e SQL:** cada uma ganha teste de equivalência, e toda mudança de schema ou função SQL atualiza os dublês em `src/testing/in-memory.ts` (`team.md`, Testing Posture).
- **Testes:** estratégia `Standard`, piso de 80% de cobertura e `npm run verify` verde, com acessibilidade verificada pelo axe nos testes ponta a ponta das telas novas.

## U1 — `u1-thin-slice`: fatia fina, renda do perfil na Divisão

**Descrição.** A menor fatia integrada que prova que a mudança se conecta de ponta a ponta no produto que já existe. A pessoa informa as fontes de rendimento no Perfil, e a Divisão de um organizador compartilhado passa a usar essa renda. Vai do banco à tela e é publicada em homologação (`team.md`, Walking Skeleton).

**Responsabilidades:**
- Componente **PersonalIncome**, com o esqueleto `domain/`, `application/`, `infrastructure/` e `contracts/` (`PersonalIncomePortV1`), e as tabelas de fonte e de histórico do valor padrão, isoladas por dono.
- Fontes de rendimento: criar, mudar o valor a partir do mês atual e encerrar a partir de um mês (US1.1; FR1.1, FR1.2, FR1.4, FR1.5).
- Tela "Perfil > Rendimentos" (a parte de fontes de R3), com o estado vazio.
- **IncomeSplit:**
  - `app.month_split` passa a ler as fontes vigentes no mês (ADR-016);
  - consentimento com o texto novo;
  - estado "esperando" com quem falta (US1.2; FR5.1 a FR5.4);
  - o painel de Divisão de R8 com o estado "esperando".
- **Migração única** (US1.5, AC1.5.3 e AC1.5.4; exceção declarada):
  - apaga `monthly_income`, os lançamentos e as séries de entrada, e as categorias de entrada;
  - troca o check de `kind` do Ledger;
  - retira o `IncomeDialog` e a faixa de renda pendente;
  - vale igual nos dois ambientes.
- **Organizadores só com gastos**, na mesma entrega da migração, para que nada na tela grave o que o banco passa a recusar (US1.5, AC1.5.1 e AC1.5.2; FR4.1, FR4.2):
  - o `QuickAdd` e a edição perdem a escolha entre entrada e saída;
  - as telas de organizador deixam de mostrar entradas;
  - um teste ponta a ponta confere que o registro rápido só oferece gasto e que uma tentativa de gravar entrada pelo servidor é recusada.
- Reação de PersonalIncome a `AccountDeleted`, depois de Organizers (ADR-018), com o teste de ordem e um teste de integração que exclui a conta de um membro com o mês aberto.
- Isolamento e testes de "outra pessoa não lê" das fontes (US7.1, AC7.1.1 e AC7.1.2 para fontes).
- Publicação em homologação e a conferência ponta a ponta da fatia, com a conta de teste fixa.

**Fora de U1:** ajuste do mês, entrada avulsa e o congelamento com ajuste (U2).

**Lacuna aceita até U2.** Entre U1 e U2, cada mês usa o valor padrão das fontes, e a pessoa só pode mudar o valor padrão a partir do mês atual; não há ajuste de um mês só nem entrada avulsa. Isso vale só em homologação, porque a produção recebe as quatro fatias juntas.

**Notas e restrições:**
- A migração descarta dados, por isso o pull request da fatia fina pede o backup do dia (`team.md`).
- `app.freeze_split_on_exit` também passa a ler as fontes já em U1, para que uma saída durante a fatia 1 não congele sem renda. Os casos de ajuste do mês chegam em U2.
- O teste de equivalência da "renda do mês" (TypeScript e SQL) nasce aqui.

## U2 — `u2-personal-income`: renda do mês e entradas só no Perfil

**Descrição.** Completa a renda da pessoa: o ajuste de um mês, a entrada avulsa e o congelamento com ajuste.

**Responsabilidades:**
- Ajuste de uma fonte num mês, inclusive para zero, e desfazer o ajuste (US1.3; FR1.3).
- Entrada avulsa com data, valor e descrição, que só soma no saldo (US1.3; FR1.6).
- Recálculo da Divisão do mês aberto quando a renda muda; mês congelado não muda (FR5.5, FR5.6, FR7.6). O congelamento usa fontes e ajustes.
- `MonthIncomeDialog`, no lugar do `IncomeDialog` (R4), e a entrada avulsa no Perfil (R5).
- Isolamento e testes de "outra pessoa não lê" dos ajustes e das entradas avulsas (US7.1). A reação a `AccountDeleted` cobre as tabelas novas (US7.2).

**Notas e restrições:**
- A entrada avulsa a partir do painel (R5, aberta em R1) é ligada à tela do painel em U4. U2 entrega o diálogo e a gravação.
- A entrada avulsa aparece nas entradas do mês de R4 e na lista do painel, que chega em U4.

## U3 — `u3-expense-ownership`: "de quem é" e confirmação

**Descrição.** Cada gasto de organizador compartilhado passa a dizer de quem é. O gasto lançado para outro membro espera a confirmação dele.

**Responsabilidades:**
- `split_mode` vira `ownership` (`split`, `author`, `member`), com `ownerMembershipId`, `confirmationStatus` e `confirmationAnsweredAt`. A migração converte `split` para `split` e `individual` para `author` (ADR-014). É um domínio de valores só: tipo, check, zod e opções da tela.
- `OwnershipChoice` no registro rápido e na edição, no lugar do `SplitMode` (R9; US2.1; FR6.1 a FR6.3, FR6.8).
- Confirmar e recusar por `app.answer_expense_confirmation`, com privilégios por coluna. Recusado, quem lançou decide (US2.2; FR6.4 a FR6.6).
- Reconfirmação ao mudar valor, data ou dono (US2.3; FR6.7).
- Séries e compras parceladas: `app.ensure_series_month` e `app.write_installments` copiam os campos novos.
- `app.month_split` soma só `split`.
- Leitura das pendências de confirmação e dos recusados, pela porta do Ledger, para a tela de Pendências (que chega em U4).
- Marcas de texto na linha do gasto: "aguardando sua confirmação", "aguardando confirmação de [nome]" e "recusado por [nome]".
- Testes de integração da confirmação: quem lançou, outro membro, UPDATE direto e não membro (US7.1).

**Notas e restrições:**
- Até U4 chegar, as pendências aparecem na própria lista do organizador. A tela R7 é de U4.

## U4 — `u4-personal-balance`: patrimônio, saldo, painel e Pendências

**Descrição.** O dinheiro passa a ser visto pela pessoa: patrimônio, saldo acumulado mês a mês, o painel geral como tela de entrada, as Pendências e a minha parte no topo de cada organizador.

**Responsabilidades:**
- Componente **PersonalBalance**, com a tabela `StartingWealth` isolada por dono e a porta `PersonalBalancePortV1`.
- Boas-vindas depois do aceite, com "Fazer depois", e o patrimônio informado, nunca negativo (US1.4; FR2.1 a FR2.3, FR3.1 a FR3.3, FR8.9; R2 e a parte de patrimônio de R3). A marca "Fazer depois" fica no Account.
- Saldo do mês e saldo acumulado pela fórmula do ADR-012, com "parcial" quando uma Divisão espera (US3.1; FR7.1 a FR7.4).
- Recálculo dos meses seguintes quando um mês passado muda (US3.2; FR7.5).
- Painel geral como tela de entrada (R1; US3.3; FR8.1 a FR8.5, FR8.7, FR8.8):
  - saldo;
  - gastos por organizador e por categoria;
  - 5 gastos recentes com "Ver todos";
  - a lista do mês com filtros (R6);
  - o diálogo da entrada avulsa (R5).
- Tela de Pendências (R7; US3.4; FR8.6), composta no WebApp com:
  - as confirmações e os recusados do Ledger;
  - as Divisões em espera do IncomeSplit;
  - o lugar para os convites de cartão, que chegam em U5.
- Topo do organizador com o total de saídas e a minha parte (R8; US3.5; FR4.3, FR9.1, FR9.2). O MonthlyOverview perde as entradas, e a exportação CSV não leva dados da pessoa (US7.1, AC7.1.3).
- Porta pública do IncomeSplit com as cotas da pessoa e as Divisões em espera, sem renda (ADR-016).
- `PersonBalanceCard`, `PendingList` e o bloco "Gastos por organizador".
- Teste de desempenho do painel com o critério do ADR-012 (36 meses, 3 organizadores, 3 s no 4G).
- Reação a `AccountDeleted` e testes de "outra pessoa não lê" do patrimônio e do saldo (US7.1, US7.2).

**Notas e restrições:**
- U4 entrega o saldo completo para o que existe até ela: sem caixinhas, as aplicações e os resgates contam zero, e o patrimônio total é o saldo. Depois:
  - U5 acrescenta ao domínio do PersonalBalance a regra da compra no cartão pelo mês da fatura (FR7.3);
  - U6 liga a `SavingsPortV1` ao PersonalBalance (aplicações, resgates e patrimônio total);
  - U7 acrescenta a regra do gasto pago com benefício, que conta zero (FR15.2).

  Por isso a dependência vai de U5, U6 e U7 para U4, e não ao contrário, mesmo com o componente PersonalBalance dependendo de Savings no catálogo.
- O tamanho de U4 e U5 (XL) em Bolts é decidido no Planejamento de Entrega.
- O painel tem lugar para os blocos de cartões, caixinhas e VR/VA, que aparecem quando as unidades deles chegam.

## U5 — `u5-shared-cards`: cartões compartilhados, fatura, pagamento e repasse

**Descrição.** Os cartões ganham um componente próprio. O dono compartilha com quem divide a casa, os dois lançam compras, cada um vê a fatura sem o Pessoal do outro, e o pagamento e o repasse ficam registrados.

**Responsabilidades:**
- Componente **Cards**:
  - recebe `card` e `manage-cards` do Account;
  - `CardsPortV1` com `getClosingDay` e `canUseCard`;
  - `AccountPortV1.getCardClosingDay` fica até o Ledger trocar de chamada, na mesma unidade (ADR-013).
- Cartões no painel e na seção Cartões (R10; US4.1; FR10.1, FR10.2, FR8.8).
- Convite, aceite, recusa, saída e fim automático do compartilhamento, com `CardShareDialog` e os convites em Pendências (R11, R7; US4.2; FR11.1 a FR11.3, FR8.6).
- Compra no cartão compartilhado, com a permissão de uso e o mês da fatura no Ledger (US4.3; FR11.4). O PersonalBalance passa a contar a compra no mês da fatura (FR7.3).
- Função restrita da fatura, que soma o Pessoal do outro sem mostrar campo nenhum dele, e `InvoiceView` (R12; US4.4; FR12.1, FR12.2).
- Pagamento e repasse lançados à mão, sem mudar o saldo, com a situação da fatura em texto (US4.5, US4.6; FR13.1 a FR13.5).
- Reação a `AccountDeleted`, apagando os cartões e encerrando os compartilhamentos, e a `MembershipEnded`, com testes de isolamento: convite pendente, compartilhamento encerrado, não membro e campos do Pessoal do outro (US7.1, US7.2).

**Notas e restrições:**
- A compra da pessoa convidada no próprio Pessoal, no cartão do dono, e a parte dela (FR13.4) ficaram em aberto na etapa de esboços refinados. O desenho funcional de U5 fecha esse ponto antes de qualquer código da fatura.
- O teste de equivalência do mês da fatura (TypeScript e SQL) nasce aqui.

## U6 — `u6-savings`: caixinhas

**Descrição.** A pessoa guarda dinheiro em caixinhas, que saem do saldo ao aplicar e voltam ao resgatar.

**Responsabilidades:**
- Componente **Savings**, com as tabelas de caixinha e de movimento isoladas por dono e a porta `SavingsPortV1`.
- Criar a caixinha, aplicar (inclusive acima do saldo), resgatar até o valor da caixinha, atualizar o valor e arquivar com valor zero (R13; US5.1; FR14.1 a FR14.4, FR14.6, FR7.4).
- Liga a `SavingsPortV1` ao PersonalBalance: aplicações e resgates entram no saldo do mês, e as caixinhas somam no patrimônio total (FR14.5), com o bloco de caixinhas no painel (FR8.8).
- Reação a `AccountDeleted` e testes de "outra pessoa não lê" (US7.1, US7.2).

## U7 — `u7-benefits`: VR/VA e textos legais novos

**Descrição.** Os benefícios VR e VA ganham um saldo paralelo, que nunca entra no saldo da pessoa. Os textos legais novos cobrem tudo o que a mudança trouxe.

**Responsabilidades:**
- Componente **Benefits**, com as tabelas de benefício e de recarga isoladas por dono e a porta `BenefitsPortV1`.
- Benefícios, recargas, saldo do benefício (que pode ficar negativo) e "Onde gastei" por organizador e categoria (R14; US6.1; FR15.1, FR15.3, FR15.4, FR8.8).
- Gasto pago com benefício:
  - `PaidWithField` no registro rápido, com a trava em Só minha (R9);
  - `paidWithBenefitId` no Ledger;
  - o gatilho do banco do ADR-015;
  - a conferência pela porta no WebApp;
  - a regra no PersonalBalance de que o gasto conta zero no saldo e fica fora da Divisão (US6.2; FR15.2, FR7.3).
- Textos legais novos, numa versão só que cobre rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado. Toda conta aceita a versão nova antes de continuar e antes das boas-vindas (US6.3; FR16.1, FR16.2, FR3.3; R2).
- Reação a `AccountDeleted` e testes de "outra pessoa não lê" e de "não lança com o benefício de outra pessoa" (US7.1, US7.2).

**Notas e restrições:**
- Até U7, as fatias 1 a 3 rodam em homologação com o aceite da versão atual dos textos (Q3). A produção só recebe as quatro fatias juntas (`team.md`, Deployment).
