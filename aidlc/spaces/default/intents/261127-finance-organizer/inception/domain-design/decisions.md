# Decisões de Arquitetura — Domain Design

**Entradas:** `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`, `codekb/money-circle/architecture.md`, `codekb/money-circle/component-inventory.md`, `inception/practices-discovery/team-practices.md` e as respostas Q1–Q9 de `domain-design-questions.md`. O catálogo de componentes está em `components.md`.

| ADR | Título | Status |
|---|---|---|
| ADR-001 | Contextos delimitados no estilo DDD, com as regras no domínio em TypeScript | Accepted |
| ADR-002 | Um único contexto Ledger para lançamentos, recorrentes e parcelados | Accepted |
| ADR-003 | Ocorrências de recorrentes gravadas ao abrir o mês; parcelas gravadas no registro | Accepted |
| ADR-004 | O autor do lançamento é a participação, não a pessoa | Accepted |
| ADR-005 | Regra da divisão no domínio, com um único acesso restrito às rendas | Accepted |
| ADR-006 | Cartões no contexto Account | Accepted |
| ADR-007 | Categorias como contexto próprio, sem ciclo com Ledger | Accepted |
| ADR-008 | MonthlyOverview como bloco só de leitura, incluindo a exportação | Accepted |
| ADR-009 | Integração entre contextos por chamadas diretas e eventos, sem ciclos | Accepted |
| ADR-010 | Camada UiKit comum e telas organizadas por área | Accepted |

---

## ADR-001: Contextos delimitados no estilo DDD, com as regras no domínio em TypeScript

### Status
Accepted

### Context
O produto tem regras de dinheiro exato (NFR5), de datas no fuso de Brasília (FR7.6), de parcelas (FR5.3, FR5.4), de divisão proporcional (FR8.5) e de não duplicar registros (FR2.7). O isolamento entre organizadores é o maior risco (NFR3, `requirements.md`). Não há código de aplicação ainda, então nada restringe a escolha (`codekb/money-circle/architecture.md`). Você pediu "o mais próximo de DDD que conseguirmos, separando tudo que for de regra" (Q1). O projeto é solo, com cobertura mínima de 80% (`team-practices.md`).

### Decision
Cada componente de domínio (Account, Organizers, Categories, Ledger, MonthlyOverview, IncomeSplit) é um contexto delimitado com três camadas: domínio em TypeScript puro, sem Supabase nem framework; aplicação com os casos de uso; e infraestrutura com os repositórios sobre o banco. Os casos de uso rodam no servidor da aplicação com a sessão da própria pessoa. O navegador não acessa as tabelas. O Row Level Security continua em toda tabela como segunda barreira de acesso, não como lugar de regra.

### Consequences
- **Positivas:** as regras são testadas sem banco nem rede, o que ajuda a cobertura de 80%; trocar o banco ou o provedor de autenticação afeta só a infraestrutura; o isolamento tem duas barreiras (o caso de uso confere a participação e o Row Level Security recusa o resto).
- **Negativas:** mais arquivos e mapeamentos entre domínio e banco do que um CRUD direto; cada leitura passa pelo servidor, o que pede atenção ao tempo de 3 segundos (NFR1).
- **Segurança:** as chaves de serviço do banco ficam só no servidor (NFR4); as políticas de Row Level Security precisam espelhar as regras de pertencimento do domínio, e os testes que tentam ler e escrever como não membro (NFR3) passam a valer para as duas barreiras.
- **Neutras:** a forma de publicar (um só deploy ou vários) é decidida em Units Generation.

### Alternatives Rejected
- **Navegador direto no banco, regras em funções do Postgres:** menos código de servidor, mas as regras ficariam em SQL, longe do domínio que você pediu, e mais difíceis de testar.
- **Misto (leitura direto, escrita pelo servidor):** dois caminhos de acesso a manter e a proteger, e as regras de leitura (percentuais, renda) ficariam fora do domínio.

---

## ADR-002: Um único contexto Ledger para lançamentos, recorrentes e parcelados

### Status
Accepted

### Context
Editar um recorrente "este e os próximos" (FR4.3) e editar ou excluir uma compra parcelada (FR5.7) alteram vários lançamentos de uma vez. Totais, divisão e exportação precisam enxergar tudo como lançamentos (FR7, FR8, FR9.1).

### Decision
O contexto Ledger é dono de `Transaction`, `RecurringSeries` e `InstallmentPurchase` (Q2). A série e a compra são agregados que geram lançamentos; a mudança de uma série ou compra e dos seus lançamentos acontece numa única transação.

### Consequences
- **Positivas:** as edições em grupo são atômicas; a regra de não duplicar é uma só para os três casos.
- **Negativas:** Ledger é o maior contexto; se crescer demais, a separação pode ser revista com base no uso.
- **Segurança:** todas as tabelas do Ledger usam a mesma regra de acesso por participação, o que reduz o número de políticas diferentes a testar.

### Alternatives Rejected
- **Contexto "Agendamentos" separado:** exigiria coordenar mudanças entre dois contextos para cada edição de série ou de parcela.
- **Três contextos (Lançamentos, Recorrentes, Parcelamentos):** mais fronteiras para o mesmo dado e as mesmas regras.

---

## ADR-003: Ocorrências de recorrentes gravadas ao abrir o mês; parcelas gravadas no registro

### Status
Accepted

### Context
Um recorrente aparece todo mês no mesmo dia, ou no último dia em meses curtos (FR4.2). "Só este mês" muda uma ocorrência (FR4.3). Os planos gratuitos limitam tarefas agendadas (`requirements.md`, perguntas em aberto). As parcelas têm número fixo, de 2 a 24 (FR5.2).

### Decision
Cada ocorrência de recorrente é gravada como `Transaction` ligada à série, de forma idempotente, na primeira vez que um mês é consultado (Q3). A série guarda até que mês já foi gravada. As parcelas de uma compra são todas gravadas no momento do registro.

### Consequences
- **Positivas:** totais, divisão e exportação leem só lançamentos; "só este mês" edita uma linha; nenhum agendador é necessário.
- **Negativas:** a primeira leitura de um mês faz uma escrita; meses que ninguém abriu ficam sem as ocorrências até serem abertos, então a exportação precisa garantir a gravação dos meses que cobre.
- **Segurança:** a gravação roda no caso de uso de leitura, com a sessão e a participação de quem abriu o mês; uma ocorrência nunca é gravada num organizador de que a pessoa não participa.

### Alternatives Rejected
- **Tarefa agendada diária:** precisa de um agendador, limitado no plano gratuito, e de tratamento de falhas da tarefa.
- **Ocorrências virtuais:** toda leitura de totais, divisão e CSV teria de recalcular as séries, e "só este mês" viraria uma exceção especial.

---

## ADR-004: O autor do lançamento é a participação, não a pessoa

### Status
Accepted

### Context
Cada lançamento mostra quem o registrou (FR2.5). Quem sai, é removido ou exclui a conta deixa os lançamentos como "ex-membro", sem dados pessoais, e os totais não mudam (FR6.5, FR9.2). A LGPD pede que dados pessoais saiam de onde não são necessários (NFR7).

### Decision
`Transaction`, `RecurringSeries` e `InstallmentPurchase` apontam para `Membership` (Q7). Quando a participação termina, Organizers apaga o vínculo com a pessoa e o nome de exibição, e marca a participação como ex-membro.

### Consequences
- **Positivas:** sair ou excluir a conta não reescreve nenhum lançamento; o dado pessoal fica num único lugar.
- **Negativas:** mostrar o autor exige consultar a participação.
- **Segurança:** apagar o vínculo numa só linha reduz a chance de restar nome ou email em lançamentos antigos; o Row Level Security dos lançamentos consulta a participação ativa de quem lê, não a do autor.

### Alternatives Rejected
- **Apontar para a pessoa e reescrever ao sair:** uma operação grande e propensa a falhas parciais na exclusão de conta.
- **Copiar o nome no lançamento:** espalharia dado pessoal por todas as linhas.

---

## ADR-005: Regra da divisão no domínio, com um único acesso restrito às rendas

### Status
Accepted

### Context
As cotas precisam das rendas de todos os membros (FR8.5), mas o padrão é os outros verem só a proporção (FR8.3). A renda é o dado mais sensível do produto (`requirements.md`, análise da intenção). Pelo ADR-001, as regras ficam no domínio em TypeScript (Q1).

### Decision
A regra da proporção e das cotas fica no domínio de IncomeSplit (Q8). Pelo Row Level Security, cada membro só lê a própria renda. Para calcular, IncomeSplit usa um único acesso restrito, no servidor, que lê as rendas de um organizador apenas para a divisão e devolve só proporções, "informada" ou "falta", cotas e o valor de quem escolheu mostrar.

### Consequences
- **Positivas:** a regra da divisão é testada como as demais; a renda escondida nunca chega ao navegador.
- **Negativas:** o servidor passa a ver rendas escondidas durante o cálculo; esse acesso precisa ser o único caminho privilegiado e ficar isolado no adaptador de IncomeSplit.
- **Segurança:** é o ponto de maior risco do design. Exige que o acesso restrito confira a participação de quem pede antes de ler; que nenhuma renda vá para logs, erros ou URLs (NFR7, NFR13); que a exportação nunca chame IncomeSplit (FR9.1); e testes automatizados mostrando que um membro nunca recebe a renda escondida de outro. O desenho do acesso (papel do banco, função ou chave) fica para NFR Design.

### Alternatives Rejected
- **Função no banco que calcula e esconde a renda até do servidor:** mais forte na privacidade, mas tira a regra do domínio, contra o que você pediu em Q1.
- **Membros leem as rendas uns dos outros, e a interface esconde:** exporia a renda no navegador; contraria FR8.3.

---

## ADR-006: Cartões no contexto Account

### Status
Accepted

### Context
O cartão é da pessoa e serve em qualquer organizador (premissa de FR5.1). Ao excluir a conta, os cartões são apagados (FR9.2).

### Decision
`Card` pertence a Account (Q4). `InstallmentPurchase` guarda só o identificador do cartão, e Ledger lê o dia de fechamento no momento do registro.

### Consequences
- **Positivas:** a exclusão de conta apaga os cartões junto com o resto dos dados da pessoa.
- **Negativas:** apagar um cartão deixa compras antigas com uma referência sem cartão; as parcelas já gravadas não mudam.
- **Segurança:** o cartão fica sob a regra de acesso por pessoa, não por organizador; outro membro do organizador não vê os cartões de ninguém.

### Alternatives Rejected
- **Em Ledger:** prenderia o cartão a um organizador.
- **Contexto próprio "Cartões":** um contexto com uma única entidade e sem regras além do dia de fechamento.

---

## ADR-007: Categorias como contexto próprio, sem ciclo com Ledger

### Status
Accepted

### Context
Categorias são criadas com o organizador, arquivadas sem apagar e ordenadas pelas 5 mais usadas pela pessoa (FR3.1–FR3.4). Ledger precisa conferir a categoria de cada lançamento, e as contagens de uso vêm dos lançamentos.

### Decision
Categories é um contexto próprio, dono de `Category` e da regra de ordem do registro rápido (Q5). Ledger chama Categories para validar a categoria e informa as contagens de uso; a RecordArea junta as categorias ativas com as contagens e entrega à regra de ordem de Categories. Categories não chama Ledger.

### Consequences
- **Positivas:** sem dependência circular; o ciclo de vida das categorias não se mistura com o dos lançamentos.
- **Negativas:** a montagem da lista do registro rápido faz duas chamadas.
- **Segurança:** categorias seguem a mesma regra de acesso por participação no organizador (FR6.8).

### Alternatives Rejected
- **Dentro de Organizers:** misturaria configuração de categorias com pertencimento e convites.
- **Dentro de Ledger:** juntaria um ciclo de vida diferente ao maior contexto.
- **Categories mantendo contagens a partir de eventos do Ledger:** criaria um ciclo entre os dois contextos.

---

## ADR-008: MonthlyOverview como bloco só de leitura, incluindo a exportação

### Status
Accepted

### Context
Saldo, categorias com percentuais que somam 100%, 6 meses e o saldo no seletor (FR7.1–FR7.3, FR6.7) chegam prontos ao BalanceCard (`codekb/money-circle/architecture.md`). As telas principais precisam ficar utilizáveis em 3 segundos no 4G (NFR1). A exportação CSV lê os lançamentos de todos os organizadores da pessoa, sem renda (FR9.1).

### Decision
MonthlyOverview não guarda dados; calcula com consultas agregadas sobre os lançamentos, sob Row Level Security, e concentra a regra de arredondamento dos percentuais (Q6). A exportação CSV também fica aqui, porque é uma leitura sobre os lançamentos.

### Consequences
- **Positivas:** as regras de leitura ficam num só lugar; a exportação não tem acesso a IncomeSplit.
- **Negativas:** MonthlyOverview depende do formato de leitura do Ledger; uma mudança no lançamento pode exigir ajuste aqui.
- **Segurança:** a exportação lê só organizadores em que a pessoa é membro ativo; células que começam com "=", "+", "-" ou "@" viram texto para evitar fórmulas (AC6.1.3).

### Alternatives Rejected
- **Dentro de Ledger:** misturaria agregados de leitura com regras de escrita.
- **Na interface:** os totais dependeriam do que foi carregado e o arredondamento ficaria espalhado.

---

## ADR-009: Integração entre contextos por chamadas diretas e eventos, sem ciclos

### Status
Accepted

### Context
Vários fatos afetam mais de um contexto: o primeiro acesso cria o espaço pessoal (FR1.6), criar um organizador cria as categorias padrão (FR3.1), apagar um organizador apaga lançamentos e categorias (FR6.6), e excluir a conta mexe em participações, posse, espaço pessoal e renda (FR9.2). Chamar todos a partir de um só lugar criaria dependências circulares.

### Decision
Um contexto chama diretamente outro mais abaixo no grafo (por exemplo, Ledger chama Organizers e Categories). Quando um contexto mais abaixo precisa avisar os de cima, publica um evento: `AccountActivated` e `AccountDeleted` (Account), `OrganizerCreated`, `OrganizerDeleted` e `MembershipEnded` (Organizers). O grafo de dependências não tem ciclos.

### Consequences
- **Positivas:** cada contexto conhece só quem está abaixo dele; a exclusão de conta se propaga por fatos, sem Account conhecer os detalhes dos outros.
- **Negativas:** a exclusão de conta e a de organizador viram uma sequência de reações; se uma reação falhar, sobra dado pessoal. A entrega confiável dos eventos (na mesma transação ou com registro de pendências) fica para NFR Design.
- **Segurança e LGPD:** a exclusão só pode ser dada como concluída quando todas as reações terminarem; essa garantia precisa de teste.

### Alternatives Rejected
- **Account chamando Organizers e IncomeSplit diretamente na exclusão:** criaria um ciclo com Organizers, que já consulta Account.
- **Apagar em cascata direto no banco entre contextos:** mais simples, mas um contexto passaria a apagar tabelas de outro, contra o ADR-001.

---

## ADR-010: Camada UiKit comum e telas organizadas por área

### Status
Accepted

### Context
O design system Orçabeto especifica Button, BalanceCard, QuickAdd e TransactionRow, mas não traz código (`codekb/money-circle/component-inventory.md`). As histórias se agrupam em jornadas (Entrar, Registrar, Acompanhar, Organizar, Dividir, Perfil) (`stories.md`), e a fatia fina passa por Entrar, Registrar e Acompanhar (`team-practices.md`).

### Decision
UiKit implementa os padrões do Orçabeto sobre o shadcn/ui, sem regras de negócio (Q9). Seis áreas de tela (SignInArea, RecordArea, TrackArea, OrganizeArea, SplitArea, ProfileArea) usam o UiKit e os contextos da sua jornada.

### Consequences
- **Positivas:** a fatia fina pode ser feita só com SignInArea, RecordArea e TrackArea; os padrões visuais ficam consistentes.
- **Negativas:** componentes novos do UiKit (seletor, painel de divisão) precisam ser especificados antes de serem usados.
- **Segurança:** a interface não decide acesso nem esconde dado sensível; isso fica nos contextos e no banco.

### Alternatives Rejected
- **Um único bloco de interface:** sem fronteira entre padrões visuais e telas.
- **Uma interface dentro de cada contexto:** duplicaria os padrões do Orçabeto.

---

## Pontos para as etapas seguintes

- Entrega confiável dos eventos entre contextos, sobretudo na exclusão de conta (ADR-009): NFR Design.
- Forma do acesso restrito às rendas e os testes de vazamento (ADR-005): NFR Requirements e NFR Design.
- O que acontece com a renda de um mês passado quando um membro sai: hoje a renda da participação é apagada, o que impede recalcular a divisão daquele mês; decidir no Functional Design se a divisão de meses fechados deve ser guardada.
- Agrupamento dos contextos em unidades publicáveis e a fatia fina: Units Generation.
