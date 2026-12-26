# Regras de Negócio — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** a U6 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`); US5.1–US5.6, US3.4, US4.5–US4.7 e US6.2 de `inception/user-stories/stories.md` (`stories`); FR8.1–FR8.9, FR9.2 e NFR7 de `inception/requirements-analysis/requirements.md` (`requirements`); o IncomeSplit e ADR-005 em `inception/domain-design/components.md` (`components`); `LedgerPortV1`, `OrganizersPortV1` e os eventos em `inception/contract-design/contract-summary.md` (`contract-summary`); as respostas Q1–Q3 de `functional-design-questions.md`. A numeração continua a da U5, que vai até o grupo 19.

```yaml
rules:
  - id: BR20.1
    statement: A divisão só existe em organizadores com 2 ou mais membros ativos.
    category: policy
    applies_to: SplitTab
    trigger: abrir um organizador
    logic: 'a aba Divisão, a escolha "Dividida / Individual" e o aviso de renda pendente só aparecem quando o organizador é compartilhado e tem 2 ou mais membros ativos; no Pessoal e num compartilhado com 1 membro, nada disso aparece'
    violation: não se aplica
    source: FR8.1, FR8.9, AC5.1.1
  - id: BR20.2
    statement: Os membros de um mês são os membros ativos hoje.
    category: policy
    applies_to: MonthSplit
    trigger: calcular a divisão de um mês
    logic: 'para qualquer mês ainda não congelado (BR20.9), os participantes são os membros ativos do organizador no momento da leitura; um membro novo aparece como "falta" nos meses passados até informar a renda deles (Q2)'
    violation: não se aplica
    source: FR8.1, FR8.6 (Q2)
  - id: BR20.3
    statement: A renda do mês é maior que zero e só a própria pessoa a informa.
    category: validation
    applies_to: MonthlyIncome
    trigger: salvar a renda
    logic: 'valor em centavos inteiros de 1 a 999999999; um por participação e mês; só a própria participação ativa grava, altera ou apaga a sua renda; "Salvar" fica desabilitado com R$ 0,00; o mês pode ser qualquer mês até o mês atual, nunca futuro'
    violation: '"Informe uma renda maior que zero" ou NOT_FOUND para outra pessoa'
    source: FR8.1, FR8.8, NFR5, AC5.1.4
  - id: BR20.4
    statement: O diálogo de renda sugere a renda do mês anterior.
    category: policy
    applies_to: MonthlyIncome
    trigger: abrir "Informar renda"
    logic: 'SE o mês ainda não tem renda da pessoa e o mês imediatamente anterior tem ENTÃO o campo vem com o valor do mês anterior para confirmar ou alterar; SENÃO vem vazio; editar uma renda existente mostra o valor atual'
    violation: não se aplica
    source: FR8.2, AC5.2.1
  - id: BR20.5
    statement: Cada membro escolhe quem vê o valor da sua renda.
    category: authorization
    applies_to: IncomeSharingSettings
    trigger: salvar a preferência
    logic: '"só a proporção" (padrão) ou "o valor"; vale para todos os meses daquele organizador; os outros veem a proporção e "informada" ou, quando ela escolheu mostrar, o valor; com exatamente 2 membros ativos, o diálogo mostra "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção."'
    violation: não se aplica
    source: FR8.3, NFR7, AC5.1.2, AC5.1.3
  - id: BR20.6
    statement: A renda só é usada com o consentimento da pessoa.
    category: policy
    applies_to: IncomeSharingSettings
    trigger: informar a primeira renda num organizador, ou retirar o consentimento
    logic: 'na primeira renda num organizador, a pessoa marca "Concordo em usar minha renda só para calcular a divisão deste organizador"; sem marcar, não salva; o aceite e a data ficam registrados; retirar o consentimento congela os meses fechados como em BR20.9 e então apaga as rendas e a preferência dela naquele organizador (Q3)'
    violation: '"Marque a concordância para salvar"'
    source: NFR7 (Q3)
  - id: BR20.7
    statement: Cada despesa de um compartilhado é dividida ou individual.
    category: policy
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: registrar ou editar uma despesa num organizador com 2 ou mais membros ativos
    logic: '"Dividida" é o padrão; quem registra pode trocar; quem edita a despesa (qualquer membro ativo, como a edição da U4 permite) também pode; receitas e lançamentos do Pessoal não têm marca; uma série e uma compra parcelada guardam a marca e a passam às ocorrências e às parcelas, como a U4 já copia os atributos da série; a lista mostra "dividida" ou "individual"'
    violation: não se aplica
    source: FR8.4, AC5.3.1, AC5.3.2, AC2.9.3, AC3.4.2
  - id: BR20.8
    statement: Proporção e cota são exatas em centavos, e somam o total.
    category: calculation
    applies_to: MonthSplit
    trigger: todos os membros do mês informaram a renda
    logic: 'total dividido = soma das despesas "dividida" do mês (getSplitExpensesTotal); a proporção de cada membro é a renda dele sobre a soma das rendas; a cota é total × renda ÷ soma, arredondada para baixo em centavos com aritmética inteira; a sobra vai, centavo a centavo, para o membro de maior proporção e, no empate, para quem informou a renda primeiro; a proporção aparece em percentual com uma casa decimal; as cotas somam exatamente o total'
    violation: não se aplica
    source: FR8.5, NFR5, AC5.4.1, AC5.4.2
  - id: BR20.9
    statement: Quem sai deixa os meses fechados congelados.
    category: policy
    applies_to: SplitSnapshot
    trigger: MembershipEnded (sair, remoção ou exclusão da conta), ou retirar o consentimento (BR20.6)
    logic: 'os membros da divisão naquele instante são os membros ativos de hoje mais a participação que está saindo; um mês até o atual está fechado quando todos eles têm renda naquele mês; para cada mês fechado ainda não congelado, grava um congelado com o total dividido do mês e, por membro, a participação, a proporção e a cota, sem nenhum valor de renda, e o motivo (saiu, removido, conta excluída ou consentimento retirado); só depois a renda e a preferência de quem sai são apagadas. O congelamento não depende de quem chama ser membro ativo: roda no banco, dentro da transação que encerrou a participação, e só aceita uma participação encerrada nessa mesma transação (ou, na retirada do consentimento, a própria participação ativa de quem chama). Um mês já congelado nunca é congelado de novo: a segunda saída o deixa como está. Um mês que não está fechado naquele instante (por exemplo, porque entrou um membro novo que ainda não informou a renda dele) não é congelado e passa a usar os membros de hoje (Q1, Q2). Depois disso, o mês congelado mostra as cotas guardadas com "Divisão guardada quando Ana saiu" (ou "foi removida", "excluiu a conta", "parou de usar a renda") e não recalcula mais'
    violation: se falhar, a ação que encerrou a participação é desfeita
    source: FR8.7, NFR7, R-03 (Q1, Q2)
  - id: BR20.10
    statement: O estado do mês segue uma ordem fixa, e sem a renda de todos não há cota.
    category: policy
    applies_to: MonthSplit
    trigger: abrir a Divisão de um mês
    logic: 'o estado é o primeiro que vale, nesta ordem: (1) congelado, quando há congelado do mês (BR20.9); (2) falta, quando algum membro do mês não informou a renda: mostra "Falta a renda de dezembro de Ana" (todos os nomes que faltam) e nenhuma cota; (3) sem despesa dividida, quando todos informaram e o total dividido é zero: mostra as proporções e "Nenhuma despesa dividida neste mês.", sem cotas; (4) completo: proporções e cotas (BR20.8). Quando a última renda chega, o mês passa de falta a completo ou sem despesa dividida. Dentro do organizador, uma faixa avisa "Ana ainda não informou a renda de dezembro" para o mês atual'
    violation: não se aplica
    source: FR8.2, FR8.6, AC5.2.2, AC5.5.1, AC5.5.2
  - id: BR20.11
    statement: Mudar a renda de um mês passado avisa antes.
    category: policy
    applies_to: MonthlyIncome
    trigger: salvar a renda de um mês anterior ao atual que já tem a divisão calculada
    logic: 'antes de salvar, mostra "As cotas de outubro vão mudar"; confirmado, salva e a divisão daquele mês é recalculada na próxima leitura; num mês congelado (BR20.9), a renda não pode mais ser mudada e o diálogo explica por quê'
    violation: '"Esta divisão foi guardada quando Ana saiu e não muda mais"'
    source: FR8.7, AC5.6.1, AC5.6.2
  - id: BR20.12
    statement: A renda escondida nunca sai do servidor.
    category: authorization
    applies_to: MonthlyIncome, MonthSplit
    trigger: qualquer leitura
    logic: 'cada pessoa lê só a própria renda; o cálculo usa um único caminho restrito que lê as rendas do organizador só para devolver proporções, "informada" ou "falta", cotas e o valor de quem escolheu mostrar; quem não é membro ativo recebe NOT_FOUND; nenhuma renda vai para logs, métricas, URLs, mensagens de erro ou exportação'
    violation: NOT_FOUND
    source: NFR3, NFR7, NFR13, ADR-005
  - id: BR20.13
    statement: Sair, ser removido ou apagar o organizador apaga a renda.
    category: policy
    applies_to: MonthlyIncome, IncomeSharingSettings, SplitSnapshot
    trigger: MembershipEnded, OrganizerDeleted
    logic: 'MembershipEnded (sair, remoção ou exclusão da conta): BR20.9 e então apaga as rendas e a preferência da participação; OrganizerDeleted: apaga rendas, preferências e congelados do organizador; repetir não faz nada'
    violation: se falhar, a ação que publicou o evento é desfeita
    source: FR9.2, NFR7, AC4.5.1, AC4.6.1, AC4.7.2, AC6.2.3
  - id: BR20.14
    statement: A métrica de sucesso conta organizadores com dois meses seguidos fechados.
    category: calculation
    applies_to: MonthSplit
    trigger: consulta de operação da métrica
    logic: 'um mês de um organizador conta como fechado quando está congelado, ou quando todos os membros ativos hoje têm renda naquele mês e o total dividido é maior que zero; a meta é atingida por um organizador que tem dois meses consecutivos fechados; a contagem é uma consulta de leitura feita pela operação sobre rendas, congelados e lançamentos, que devolve só a quantidade de organizadores, sem valores nem nomes; abrir a Divisão não grava nada para a métrica'
    violation: não se aplica
    source: AC5.4.3, NFR13
```

## Resumo

| Regra | Em uma frase |
|---|---|
| BR20.1 | Divisão só com 2 ou mais membros ativos |
| BR20.2 | Membros do mês são os ativos hoje |
| BR20.3 | Renda maior que zero, só pela própria pessoa |
| BR20.4 | Sugere a renda do mês anterior |
| BR20.5 | "Só a proporção" ou "o valor", com aviso para 2 pessoas |
| BR20.6 | Consentimento na primeira renda; retirar apaga |
| BR20.7 | Despesa dividida ou individual, passada a séries e parcelas |
| BR20.8 | Cotas exatas em centavos, sobra na maior proporção |
| BR20.9 | Quem sai deixa os meses fechados congelados |
| BR20.10 | Sem todas as rendas, sem cota, com quem falta |
| BR20.11 | Mês passado avisa antes; congelado não muda |
| BR20.12 | Renda escondida nunca sai do servidor |
| BR20.13 | Limpezas ao sair e ao apagar o organizador |
| BR20.14 | Mês fechado conta para a métrica |
