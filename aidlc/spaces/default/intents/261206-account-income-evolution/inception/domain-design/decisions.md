# Decisões de Arquitetura — Dinheiro no nível da pessoa

**Entradas:** `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`, `inception/refined-mockups/mockups.md`, `codekb/money-circle/architecture.md`, `codekb/money-circle/component-inventory.md`, `inception/practices-discovery/team-practices.md`, as decisões ADR-001 a ADR-010 da primeira entrega (intenção 261127-finance-organizer) e as respostas Q1 a Q4 de `domain-design-questions.md`. O catálogo de componentes está em `components.md`.

A numeração continua a da primeira entrega. ADR-001 a ADR-010 seguem valendo, com duas mudanças registradas aqui: ADR-006 (cartões no Account) é substituído por ADR-013, e ADR-005 (único acesso restrito às rendas) é mantido e estendido por ADR-016.

| ADR | Título | Status |
|---|---|---|
| ADR-011 | Dados de dinheiro da pessoa em componentes por área, com tabelas isoladas por dono | Accepted |
| ADR-012 | PersonalBalance dono do patrimônio, do saldo e do painel; MonthlyOverview só do organizador | Accepted |
| ADR-013 | Componente Cards para cartões, compartilhamento, pagamento e repasse; fatura por função restrita | Accepted (substitui ADR-006) |
| ADR-014 | "De quem é" e confirmação no próprio gasto, no Ledger | Accepted |
| ADR-015 | Benefits lê o Ledger; o Ledger não chama o Benefits | Accepted |
| ADR-016 | A Divisão usa a renda do perfil só dentro do banco | Accepted (estende ADR-005) |
| ADR-017 | Direção das dependências novas e o ciclo Ledger, Cards e Organizers | Accepted |
| ADR-018 | Ordem dos assinantes de AccountDeleted: congelar antes de apagar | Accepted |

---

## ADR-011: Dados de dinheiro da pessoa em componentes por área, com tabelas isoladas por dono

### Status
Accepted

### Context
Rendimentos, entradas avulsas, caixinhas e VR/VA passam a ser da pessoa, não de um organizador (FR1, FR14, FR15). Hoje o único dado da pessoa fora do perfil são os cartões, isolados por `person_id = auth.uid()` (`codekb/money-circle/architecture.md`, "Isolamento por RLS em três chaves"). A revisão dos requisitos deixou em aberto onde esses dados moram (raid-log R7). As áreas chegam em fatias diferentes: rendimentos na 1, caixinhas na 3, VR/VA na 4 (`stories.md`). Ninguém além da pessoa lê ou muda esses dados (FR17.1), e a regra do projeto exige RLS em toda tabela.

### Decision
Três componentes novos, cada um com tabelas próprias isoladas por dono e com o esqueleto de sempre (`domain/`, `application/`, `infrastructure/`, `contracts/`):
- **PersonalIncome**: fontes, histórico do valor padrão, ajustes do mês e entradas avulsas;
- **Savings**: caixinhas e movimentos;
- **Benefits**: benefícios e recargas.

Toda tabela nova tem RLS ligada e forçada com `person_id = auth.uid()` (ou pelo dono do item pai). Cada componente reage a `AccountDeleted` apagando os próprios dados na mesma transação da exclusão de conta (FR17.3).

### Consequences
- **Positivas:** cada fatia mexe num módulo só; as regras de cada área (histórico de valor, resgate limitado, saldo paralelo) ficam separadas e testáveis em domínio puro; a chave de RLS é a mesma que já existe para `card` e `user_profile`.
- **Negativas:** três esqueletos de módulo, três portas e três assinantes de `AccountDeleted` a mais; a composição por requisição (`servicesFor`) cresce, o que reforça a oportunidade apontada no código de separá-la por área.
- **Segurança:** nenhuma tabela nova é lida por outra pessoa pela RLS; a única exceção é a leitura da renda pela Divisão, só dentro do banco (ADR-016). Os testes de integração tentam ler e escrever esses dados como outra pessoa e como membro do mesmo organizador.
- **Neutras:** a ordem de construção segue as fatias; a etapa de Geração de Unidades decide como os componentes viram unidades.

### Alternatives Rejected
- **Um componente PersonalFinance único (Q1 B):** menos esqueleto, mas cresceria a cada fatia e misturaria regras que mudam em momentos diferentes.
- **Guardar no organizador Pessoal (Q1 C):** reaproveitaria a RLS por organizador, mas prenderia a renda a um organizador, e a exclusão de organizador e as leituras por organizador teriam de tratar dados que não são dele.

---

## ADR-012: PersonalBalance dono do patrimônio, do saldo e do painel; MonthlyOverview só do organizador

### Status
Accepted

### Context
O saldo da pessoa começa no patrimônio informado e, mês a mês, soma entradas e resgates e tira a minha parte nas saídas de todos os organizadores e as aplicações (FR2, FR7). O painel mostra o saldo, a minha parte por organizador, os gastos por categoria e a lista do mês (FR8), e o topo de cada organizador mostra a minha parte (FR9.1). Mudar qualquer mês passado recalcula os seguintes (FR7.5, NFR9). O MonthlyOverview atual calcula entradas menos gastos de um organizador e nunca lê o IncomeSplit (ADR-005, ADR-008). A base do código já aponta a falta de uma "leitura agregada por pessoa como porta própria" (`architecture.md`, Improvement Opportunities).

### Decision
Um componente novo, **PersonalBalance**, é dono do patrimônio informado (`StartingWealth`, uma linha por pessoa, com o mês de início) e da fórmula do saldo. Ele calcula o saldo na leitura, mês a mês desde o início, a partir das portas de PersonalIncome, Ledger, IncomeSplit e Savings, e monta as leituras do painel e a minha parte do topo do organizador. A regra da minha parte (Pessoal 100%, Dividida pela cota, Só minha ou Só de [nome] confirmado 100%, pendente, recusado e pago com benefício zero, cartão pelo mês da fatura) fica em funções puras do domínio dele. O MonthlyOverview continua só do organizador: o topo passa a dar o total de saídas sem pendentes e recusados, e a exportação não leva nada da pessoa.

### Consequences
- **Positivas:** uma fórmula só para o saldo, testada em domínio puro; o painel e o topo do organizador usam a mesma regra, então a soma por organizador bate com o topo (AC de FR8.3); o MonthlyOverview não ganha dados da pessoa e mantém a fronteira de ADR-005.
- **Negativas:** o saldo calculado na leitura percorre todos os meses desde o início, com uma leitura por organizador em cada mês (N meses × M organizadores); com muitos meses isso pode ficar lento. Critério para mudar: se o teste de desempenho do painel com 36 meses de histórico e 3 organizadores passar de 3 segundos no celular com 4G (NFR1), ou se o tempo de servidor dessa leitura passar de 1 segundo, o PersonalBalance passa a guardar um resumo por mês, invalidado a partir do mês mudado. A etapa de NFR fixa o teste; a fronteira não muda.
- **Segurança:** o PersonalBalance só lê dados da própria pessoa e a cota dela nos organizadores; nunca recebe renda de outro membro, porque o IncomeSplit só lhe devolve cotas e esperas (ADR-016).
- **Neutras:** a tela de Pendências é composta no WebApp a partir de Ledger, IncomeSplit e Cards, sem um módulo próprio.

### Alternatives Rejected
- **Estender o MonthlyOverview (Q2 B):** menos módulos, mas misturaria a visão do organizador com a da pessoa e aproximaria a renda de um bloco que nunca a leu.
- **PersonalBalance e Dashboard separados (Q2 C):** separaria o cálculo da montagem, mas o painel é quase todo o saldo; o segundo módulo seria fino e só repassaria chamadas.

---

## ADR-013: Componente Cards para cartões, compartilhamento, pagamento e repasse; fatura por função restrita

### Status
Accepted (substitui ADR-006, "Cartões no contexto Account")

### Context
Na primeira entrega o cartão era só da pessoa e servia para encaixar parcelas no mês certo (ADR-006). Agora o dono convida quem divide com ele um organizador ativo, a convidada aceita, os dois lançam compras no cartão, cada um vê a fatura com o Pessoal do outro só somado, e o pagamento e o repasse são lançados à mão sem mudar o saldo (FR10 a FR13). As compras são gastos do Ledger em organizadores diferentes; uma pessoa não pode ler, pela RLS, o Pessoal da outra. O Ledger precisa do dia de fechamento para calcular o mês da fatura.

### Decision
Um componente novo, **Cards**, recebe a tabela `card` e o caso de uso de cartões do Account e passa a ser dono de `CardShare`, `InvoicePayment` e `InvoiceTransfer`. A porta `AccountPortV1.getCardClosingDay` é substituída por `CardsPortV1` (fechamento e "esta pessoa pode usar este cartão"); a porta antiga fica até o Ledger trocar de chamada, na mesma entrega. A fatura é montada por uma função restrita do banco (SECURITY DEFINER, `search_path` vazio, que confere se o chamador é o dono ou a convidada aceita), a única que lê as compras de um cartão através dos organizadores. Ela devolve as compras visíveis à pessoa, o Pessoal do outro só como soma, os totais, a parte da convidada e a situação; nunca devolve descrição, categoria ou data do Pessoal do outro (FR12.2). O compartilhamento termina sozinho quando o Cards recebe `MembershipEnded` e os dois deixam de dividir algum organizador ativo.

### Consequences
- **Positivas:** um dono só para o cartão e tudo o que gira em volta dele; o Cards nunca chama o Ledger, o que evita um ciclo direto Cards ↔ Ledger (o ciclo de três arestas que passa pelo Organizers está no ADR-017); a privacidade do Pessoal é garantida no banco, não na tela.
- **Negativas:** mover `card` entre módulos mexe em código que funciona (dublês em memória, testes do Account e o assinante de `AccountDeleted`); a função da fatura é SQL a mais, com regra de mês de fatura que existe também em TypeScript e precisa de teste de equivalência (team-practices).
- **Segurança:** a função da fatura é um caminho restrito novo e entra na lista dos que leem dados de outra pessoa; os testes de integração conferem que um não membro, um convite pendente e um compartilhamento encerrado não leem nada, e que o Pessoal do outro não vaza campo nenhum além da soma.
- **Neutras:** a tabela física pode manter o nome `card`; a mudança é de dono no código.

### Alternatives Rejected
- **Cartões no Account e um CardInvoices novo (Q3 B):** não mexeria no Account, mas o cartão e o compartilhamento teriam dois donos, e o Ledger dependeria dos dois.
- **Tudo no Ledger (Q3 C):** menos portas, mas o maior módulo ficaria maior, e pagamento e repasse não são gastos.
- **Fatura montada no TypeScript lendo o Ledger:** o Cards teria de chamar o Ledger (ciclo com Ledger → Cards) e o Ledger teria de devolver compras de um organizador que a pessoa não pode ler.

---

## ADR-014: "De quem é" e confirmação no próprio gasto, no Ledger

### Status
Accepted

### Context
Cada gasto de organizador compartilhado passa a ter três opções: Dividida, Só minha e Só de [nome] (FR6.1). Só de [nome] fica aguardando até a pessoa nomeada confirmar ou recusar; recusado, quem lançou decide; editar valor, data ou dono pede confirmação de novo; numa compra parcelada ou série, vale para todas as parcelas (FR6.4 a FR6.8). Hoje o `split_mode` tem dois valores, e a base do código recomenda tratá-lo como um domínio de valores único antes de acrescentar modos (`architecture.md`).

### Decision
O Ledger troca `split_mode` por `ownership` com três valores (`split`, `author`, `member`), mais `ownerMembershipId` (só em `member`), `confirmationStatus` (`pending`, `confirmed`, `refused`; nulo fora de `member`) e `confirmationAnsweredAt`. O domínio de valores é um só: tipo TypeScript, check no banco, esquema zod e opções da tela. Confirmar e recusar são casos de uso do Ledger, liberados só à participação nomeada. No banco, a garantia é uma função restrita, `app.answer_expense_confirmation` (SECURITY DEFINER, `search_path` vazio), que confere que o chamador é a participação nomeada e ativa e muda só `confirmationStatus` e `confirmationAnsweredAt`; o papel `authenticated` perde o privilégio de UPDATE nessas duas colunas, então nenhum outro caminho as muda direto. Editar um gasto confirmado em valor, data ou dono volta a `pending`. Em séries e compras parceladas, o estado fica na série ou na compra e é copiado para as ocorrências e parcelas que o banco escreve.

### Consequences
- **Positivas:** a confirmação nasce, muda e some com o gasto, numa transação; apagar o gasto apaga o pedido; a lista de pendências é uma consulta do Ledger.
- **Negativas:** a migração converte `split_mode` (`split` vira `split`, `individual` vira `author`) e o check muda; as funções que escrevem ocorrências e parcelas (`app.ensure_series_month`, `app.write_installments`) passam a copiar os campos novos; os dublês em memória mudam junto (team-practices).
- **Segurança:** a pessoa nomeada pode mudar só a situação da confirmação, não o resto do gasto; isso é conferido no banco pela função e pelos privilégios por coluna, não só no caso de uso. O teste de integração tenta confirmar como quem lançou, como outro membro e por UPDATE direto.
- **Neutras:** a Divisão (`app.month_split`) passa a somar só `split`; `member` confirmado e `author` são 100% de uma pessoa.

### Alternatives Rejected
- **ExpenseConfirmation à parte (Q4 B):** Ledger menor, mas cada edição de gasto coordenaria dois donos na mesma transação, e apagar um gasto exigiria um evento só para limpar o pedido.

---

## ADR-015: Benefits lê o Ledger; o Ledger não chama o Benefits

### Status
Accepted

### Context
Um gasto pode ser pago com VR/VA da própria pessoa: ele aparece no organizador, mas não entra no saldo nem na Divisão, e só pode ser Só minha (FR15.2, Q4 dos esboços refinados). O saldo do benefício é a soma das recargas menos os gastos pagos com ele, e a tela mostra onde foi gasto (FR15.3, FR15.4). Se o Ledger chamasse o Benefits para conferir o benefício e o Benefits lesse o Ledger para o saldo, haveria ciclo.

### Decision
O gasto guarda `paidWithBenefitId`. O Ledger não chama o Benefits: um gatilho `BEFORE INSERT OR UPDATE` em `transaction` e `recurring_series` (função SECURITY DEFINER, `search_path` vazio) confere, quando `paidWithBenefitId` vem preenchido, que o benefício existe, é da pessoa da participação autora e não está arquivado, e que o gasto é `author` e sem cartão. O gatilho vale para todo caminho de escrita, inclusive as ocorrências que o banco grava. O WebApp também confere pela porta do Benefits antes de chamar o Ledger, para dar a mensagem certa. O Benefits lê, pela porta do Ledger, os gastos pagos com cada benefício, por mês, organizador e categoria, e calcula o saldo.

### Consequences
- **Positivas:** sem ciclo entre Ledger e Benefits; a regra "só Só minha" vale mesmo se a tela errar.
- **Negativas:** a conferência fica em dois lugares (WebApp para a mensagem, banco para a garantia); o gatilho lê uma tabela do Benefits, o que é uma leitura entre donos e entra na lista de caminhos restritos (ADR-017).
- **Segurança:** ninguém lança um gasto com o benefício de outra pessoa; o teste de integração tenta.
- **Neutras:** apagar um benefício com gastos é proibido; arquivar mantém os gastos ligados.

### Alternatives Rejected
- **Ledger chama `BenefitsPortV1`:** mais simples de ler, mas cria o ciclo Ledger ↔ Benefits.
- **Gasto com VR/VA como lançamento do Benefits:** sairia do organizador, contra FR15.2, que pede que ele apareça lá.

---

## ADR-016: A Divisão usa a renda do perfil só dentro do banco

### Status
Accepted (estende ADR-005)

### Context
A renda deixa de ser por vínculo (`monthly_income`) e passa a vir das fontes do perfil (FR5.1). ADR-005 garante que `app.month_split` é o único leitor da renda de outros membros e que a renda escondida nunca sai do banco (FR5.4). O congelamento (`app.freeze_split_on_exit`) também lê rendas. As tabelas do PersonalIncome são isoladas por dono (ADR-011), então nenhum caso de uso do IncomeSplit pode lê-las pela RLS.

### Decision
`app.month_split` e `app.freeze_split_on_exit` passam a calcular a renda de cada membro ativo no mês a partir das fontes do PersonalIncome (valor padrão vigente mais ajuste, sem entradas avulsas). As duas continuam SECURITY DEFINER, com `search_path` vazio, e continuam devolvendo só proporção, cota e a renda de quem escolheu mostrá-la. O IncomeSplit mantém o consentimento e a visibilidade por vínculo e ganha uma porta pública com as cotas da pessoa e as Divisões em espera, sem valor de renda. `monthly_income` sai na migração (FR4.2).

### Consequences
- **Positivas:** a fronteira de ADR-005 continua a mesma, só com outra fonte; o PersonalBalance recebe cotas, nunca rendas.
- **Negativas:** a regra "renda do mês" existe no PersonalIncome (TypeScript, para a própria pessoa) e no SQL (para a Divisão); precisa de teste de equivalência (team-practices). Mudar uma fonte recalcula a Divisão de todos os organizadores da pessoa no mês aberto.
- **Segurança:** as duas funções passam a ler tabelas do PersonalIncome; os testes de integração conferem que a renda de quem escolheu proporção nunca aparece no resultado e que um não membro não chama a função com proveito.
- **Neutras:** o congelamento guarda proporções e cotas, nunca renda, como já faz. Ele precisa rodar enquanto as fontes de quem sai ainda existem; a ordem na exclusão de conta está no ADR-018.

### Alternatives Rejected
- **IncomeSplit lê a renda pela porta do PersonalIncome:** a porta rodaria com a sessão da pessoa e só veria a própria renda; abrir a RLS para membros do mesmo organizador exporia a renda de quem escolheu esconder.
- **Copiar a renda do perfil para cada vínculo:** dados duplicados que podem divergir, e a renda voltaria a ser por organizador.

---

## ADR-017: Direção das dependências novas e o ciclo Ledger, Cards e Organizers

### Status
Accepted (complementa ADR-009)

### Context
ADR-009 pede integração por chamadas diretas e eventos, sem ciclos. Na prática, a primeira entrega já tem dois: Organizers → Ledger (contagem de lançamentos antes de excluir o organizador) com Ledger → Organizers, e Categories → Ledger (uso por categoria) com Ledger → Categories. O código os resolve dando a cada caso de uso só o recorte da porta que ele usa (`Pick<LedgerPortV1, "countOrganizerTransactions">` em `src/organizers/application/scope.ts`), montado na composição por requisição. Esta frente acrescenta cinco componentes e várias leituras cruzadas. O Ledger passa a chamar o Cards, e o Cards chama o Organizers, o que fecha Ledger → Cards → Organizers → Ledger.

### Decision
As dependências novas seguem uma direção só, com uma exceção declarada:
- leituras de cima para baixo: WebApp → PersonalBalance → (PersonalIncome, IncomeSplit, Ledger, Savings, Organizers, Categories); Benefits → Ledger; MonthlyOverview → Ledger;
- o Ledger chama só Organizers, Categories e Cards; o Cards chama só Organizers e nunca o Ledger;
- nenhum componente chama o PersonalBalance, o Benefits, o Savings ou o PersonalIncome além do WebApp e do PersonalBalance;
- avisos de baixo para cima são eventos (`AccountDeleted`, `MembershipEnded`, `OrganizerDeleted`), nunca chamadas;
- **exceção declarada:** o ciclo de três arestas Ledger → Cards → Organizers → Ledger fica, porque a aresta Organizers → Ledger é herdada e as duas novas são necessárias (FR11.1, FR13.1). Ele é resolvido como os herdados: o Ledger recebe só `Pick<CardsPortV1, "getClosingDay" | "canUseCard">`, o Cards só `Pick<OrganizersPortV1, …>` com a consulta de quem divide um organizador, e a composição monta os recortes na ordem Organizers, Cards, Ledger, passando ao Organizers o recorte de contagem do Ledger como hoje. Os dublês em memória implementam cada recorte isolado, sem montar o módulo do outro lado;
- leituras que cruzam donos e não cabem nessa direção são caminhos restritos do banco (SECURITY DEFINER, `search_path` vazio). Lista completa desta frente:
  - novos: a função da fatura (ADR-013), o gatilho do benefício em `transaction` e `recurring_series` (ADR-015) e `app.answer_expense_confirmation` (ADR-014);
  - mudados: `app.month_split` e `app.freeze_split_on_exit`, que passam a ler as fontes do PersonalIncome (ADR-016); `app.ensure_series_month` e `app.write_installments`, que passam a copiar `ownership`, `ownerMembershipId`, `confirmationStatus` e `paidWithBenefitId` da série ou da compra (ADR-014); e as funções de exclusão de conta, que passam a apagar os dados dos componentes novos (ADR-018).

### Consequences
- **Positivas:** nenhum componente novo além do Cards entra em ciclo; os ciclos que existem são explícitos e resolvidos do mesmo jeito; a lista de caminhos restritos está completa para quem for implementar.
- **Negativas:** o ciclo com o Cards obriga a composição a seguir uma ordem fixa; três caminhos restritos novos e seis mudados, cada um com teste de integração próprio, e alguns com regra também em TypeScript, que pede teste de equivalência (team-practices).
- **Segurança:** a lista de caminhos restritos cresce de forma explícita e documentada; nenhum caminho novo usa o papel sem pessoa (`withServerCall`).
- **Neutras:** a regra de ESLint que limita o acesso ao banco continua a mesma. Desfazer os ciclos herdados (por exemplo, a contagem feita no WebApp) fica como melhoria fora desta frente.

### Alternatives Rejected
- **Desfazer agora o ciclo herdado Organizers → Ledger:** tiraria o Cards do ciclo, mas mexe na exclusão de organizador, que funciona e não é escopo desta frente.
- **Cards perguntar ao WebApp quem divide um organizador:** tiraria a aresta Cards → Organizers, mas a regra do convite (FR11.1) sairia do domínio do Cards.
- **Eventos para todas as leituras:** os eventos rodam na mesma transação de quem publica e não servem para leituras sob demanda.

---

## ADR-018: Ordem dos assinantes de AccountDeleted: congelar antes de apagar

### Status
Accepted

### Context
Ao excluir a conta, o Account publica `AccountDeleted` numa transação só (FR17.3). O Organizers encerra os vínculos da pessoa, e cada `MembershipEnded` faz o IncomeSplit congelar a Divisão (FR5.6). Agora o congelamento lê a renda das fontes do PersonalIncome (ADR-016), e o PersonalIncome também reage a `AccountDeleted`, apagando essas fontes. Se o PersonalIncome rodasse antes, o mês congelado dos outros membros sairia sem a renda de quem saiu, errado para sempre. O barramento (`src/platform/events/bus.ts`) roda os assinantes de um canal na ordem em que foram registrados e entrega os eventos encadeados na mesma transação antes do próximo assinante.

### Decision
A ordem dos assinantes de `AccountDeleted` é fixa no registro de eventos:
1. Organizers, que encerra os vínculos e publica `MembershipEnded` (o congelamento roda aqui, com as fontes ainda presentes) e `OrganizerDeleted`;
2. Cards, que encerra os compartilhamentos e apaga os cartões;
3. PersonalIncome, PersonalBalance, Savings e Benefits, que apagam os dados da pessoa.

Um teste do registro confere essa ordem (`subscribersOf("AccountDeleted")`). Um teste de integração exclui a conta de um membro de um organizador com o mês aberto e confere que o mês congelado dos outros usa a renda de quem saiu.

### Consequences
- **Positivas:** o congelamento sempre vê a renda certa; a garantia vem de um mecanismo que já existe e já é testado.
- **Negativas:** a ordem fica num registro central que é preciso manter; um assinante novo de `AccountDeleted` tem de entrar na posição certa.
- **Segurança:** nenhum dado da pessoa sobra depois da transação; se qualquer assinante falhar, a exclusão inteira é desfeita, como hoje.
- **Neutras:** a saída e a remoção de um organizador não apagam fontes, então não dependem dessa ordem.

### Alternatives Rejected
- **Chamar o congelamento direto no caso de uso de exclusão:** duplicaria o caminho que `MembershipEnded` já cobre.
- **Congelar lendo uma cópia da renda guardada no vínculo:** voltaria a ter renda por vínculo, o que a frente retira (FR4.2).
