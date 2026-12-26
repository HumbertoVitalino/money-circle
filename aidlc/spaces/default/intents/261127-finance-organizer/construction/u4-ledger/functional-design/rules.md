# Regras de Negócio — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Entradas:** as mesmas de `entities.md`: `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements` (FR2, FR4, FR5, FR6.4, FR6.6, FR9.2), `components`, `contract-summary` e as respostas Q1–Q4. A numeração continua a da U3, que vai até o grupo 13. As regras de valor e de categoria da U1 continuam valendo.

```yaml
rules:
  - id: BR14.1
    statement: O registro rápido grava despesa ou receita.
    category: policy
    applies_to: Transaction
    trigger: registrar
    logic: '"Saída" é o padrão; "Entrada" troca as categorias para as de receita, na ordem do registro rápido (U2); o aviso é "Gasto registrado." ou "Receita registrada."'
    violation: não se aplica
    source: FR2.1, FR2.3, AC2.2.1, AC2.2.2
  - id: BR14.2
    statement: A data e o organizador podem mudar antes de registrar.
    category: validation
    applies_to: Transaction
    trigger: registrar
    logic: 'a data padrão é hoje em São Paulo; SE a data digitada for mais de 12 meses depois de hoje ENTÃO recusa (Q4); SE o lançamento for recorrente e a data for mais de 12 meses antes de hoje ENTÃO recusa, para limitar as ocorrências gravadas de uma vez; o limite não vale para as datas que o sistema calcula (parcelas e ocorrências); o organizador é escolhido entre aqueles em que a pessoa é membro ativo, com o último usado como padrão; registrar torna o organizador escolhido o último usado'
    violation: '"Escolha uma data até 12 meses à frente" ou "Um recorrente começa no máximo 12 meses atrás"'
    source: FR2.1, FR2.2, AC2.3.1 (Q4)
  - id: BR14.3
    statement: A descrição é opcional, com até 140 caracteres.
    category: validation
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: digitar ou salvar
    logic: aparada nas pontas, sem quebras de linha; o campo para em 140 e mostra o contador; vazia vira ausente
    violation: o campo não aceita mais caracteres
    source: FR2.1, AC2.3.2
  - id: BR14.4
    statement: Desfazer apaga o que acabou de ser registrado.
    category: policy
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: tocar em "Desfazer" no aviso de 5 segundos
    logic: 'apaga o lançamento avulso, ou a série inteira com as suas ocorrências, ou a compra com todas as parcelas; só quem registrou, e só até 10 segundos depois do registro no servidor; depois disso, a correção é pela edição'
    violation: '"Não dá mais para desfazer. Edite o lançamento."'
    source: FR2.3, AC2.4.1, AC2.4.2
  - id: BR14.5
    statement: Qualquer membro ativo edita um lançamento avulso.
    category: policy
    applies_to: Transaction
    trigger: salvar a edição (T6)
    logic: 'muda valor, categoria (do mesmo tipo), data (dentro de BR14.2) e descrição; tipo e organizador não mudam; sair com mudanças pergunta "Descartar alterações?"'
    violation: as validações de valor, categoria, data e descrição
    source: FR2.4, FR6.4, AC2.5.1
  - id: BR14.6
    statement: Excluir pede confirmação.
    category: policy
    applies_to: Transaction
    trigger: excluir
    logic: 'a confirmação diz o que será excluído; confirmado, apaga; cancelado, nada muda; qualquer membro ativo exclui'
    violation: não se aplica
    source: FR2.4, FR6.4, AC2.5.2
  - id: BR14.7
    statement: Um registro nunca é duplicado nem perdido.
    category: policy
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: registrar ou "Tentar de novo"
    logic: 'a chave de idempotência gerada ao abrir o formulário fica no lançamento avulso, na série (e na primeira ocorrência) ou na compra, única por participação autora; durante o envio aparece "Salvando…" e o botão fica desabilitado; em falha, o que foi digitado continua e "Tentar de novo" reenvia com a mesma chave; um reenvio com a mesma chave e os mesmos dados devolve o que já foi gravado; com dados diferentes, é recusado com CONFLICT, como na U1'
    violation: '"Não foi possível salvar. Seu lançamento continua aqui."'
    source: FR2.6, FR2.7, AC2.6.1, AC2.6.2, AC2.6.3
  - id: BR14.8
    statement: A lista do mês mostra as marcas e garante o mês antes de ler.
    category: policy
    applies_to: lista do mês
    trigger: abrir um mês
    logic: chama "garantir o mês" (BR15.6) e lista; ocorrências mostram "recorrente" e parcelas mostram "n/N"
    violation: não se aplica
    source: FR4.5, FR5.5, AC3.4.1, AC3.4.2
  - id: BR14.9
    statement: Totais e exportação contam todos os lançamentos do período.
    category: calculation
    applies_to: getMonthTotals, getMonthExpensesByCategory, getMonthlyTotals, listTransactionsForExport
    trigger: ler um mês ou um intervalo
    logic: avulsos, ocorrências gravadas e parcelas entram pela data (occurredOn), separados por tipo; categorias arquivadas entram; nada de renda (U6) entra na exportação; o mês é garantido antes da leitura
    violation: não se aplica
    source: FR7.1, FR9.1, contrato 3
  - id: BR15.1
    statement: '"Repetir todo mês" cria uma série que começa no próprio lançamento.'
    category: policy
    applies_to: RecurringSeries, Transaction
    trigger: registrar com "Repetir todo mês"
    logic: a série guarda tipo, valor, categoria, descrição, organizador, autora, o dia do mês da data e o mês da data como início e como último mês gravado; o lançamento registrado é a ocorrência desse mês; cada ocorrência copia todos os atributos de lançamento que a série guarda, inclusive os que outras unidades acrescentarem à série (como a marca de divisão da U6), para uma ocorrência dividida continuar dividida
    violation: não se aplica
    source: FR4.1, AC2.9.1, AC2.9.3
  - id: BR15.2
    statement: A ocorrência cai no mesmo dia, ou no último dia de meses mais curtos.
    category: calculation
    applies_to: RecurringSeries
    trigger: gravar uma ocorrência
    logic: o dia efetivo é o menor entre o dia da série e o último dia do mês
    violation: não se aplica
    source: FR4.2, AC2.9.2
  - id: BR15.3
    statement: '"Só este mês" muda só a ocorrência.'
    category: policy
    applies_to: Transaction
    trigger: editar uma ocorrência e escolher "só este mês"
    logic: altera só aquele lançamento; a série e as outras ocorrências não mudam; a ocorrência continua marcada como recorrente
    violation: não se aplica
    source: FR4.3, AC2.10.2
  - id: BR15.4
    statement: '"Este e os próximos" muda a série a partir daquele mês.'
    category: policy
    applies_to: RecurringSeries, Transaction
    trigger: editar uma ocorrência e escolher "este e os próximos"
    logic: 'SE o mês for o primeiro da série ENTÃO a própria série é alterada; SENÃO a série é encerrada naquele mês e uma série nova começa nele com os valores novos, o dia da data editada, a mesma autora, o mesmo fim e o mesmo último mês gravado da antiga; as ocorrências já gravadas daquele mês em diante passam para a série nova com os valores novos; as anteriores não mudam'
    violation: não se aplica
    source: FR4.3, AC2.10.1
  - id: BR15.5
    statement: Encerrar um recorrente a partir de um mês remove esse mês e os seguintes.
    category: policy
    applies_to: RecurringSeries
    trigger: encerrar a partir de um mês, ou excluir com "este e os próximos"
    logic: grava o mês como endMonth; apaga as ocorrências já gravadas daquele mês em diante; as anteriores ficam; SE o mês for o início da série ENTÃO a série e todas as ocorrências são apagadas
    violation: não se aplica
    source: FR4.4, AC2.10.3 (Q3)
  - id: BR15.6
    statement: Garantir o mês grava as ocorrências que faltam, uma única vez.
    category: policy
    applies_to: RecurringSeries, Transaction
    trigger: abrir um mês, resumo, divisão ou exportação
    logic: 'SE o mês pedido for mais de 12 meses depois do mês atual ENTÃO nada é gravado e a leitura segue; SENÃO, para cada série do organizador que alcança o mês e cujo último mês gravado é anterior a ele, grava as ocorrências dos meses seguintes até ele, dentro de início e fim, e avança o último mês gravado; com o início limitado a 12 meses atrás (BR14.2), uma chamada grava no máximo 25 ocorrências por série; meses já gravados nunca são gravados de novo, então uma ocorrência excluída "só este mês" não volta; dois pedidos ao mesmo tempo dão o mesmo resultado'
    violation: não se aplica
    source: FR4.2, ADR-003, contrato 3
  - id: BR15.7
    statement: Excluir uma ocorrência pergunta o alcance.
    category: policy
    applies_to: Transaction, RecurringSeries
    trigger: excluir uma ocorrência
    logic: '"só este mês" apaga só a ocorrência; "este e os próximos" aplica BR15.5 a partir daquele mês'
    violation: não se aplica
    source: FR2.4, FR4.4 (Q3)
  - id: BR15.8
    statement: A exportação garante cada série até o mês atual.
    category: policy
    applies_to: exportação (U5)
    trigger: exportar
    logic: antes de ler, garante o mês atual de cada organizador exportado, o que grava as ocorrências desde o início de cada série até o mês atual; meses futuros não entram
    violation: não se aplica
    source: FR9.1, R-01 do Domain Design (Q2)
  - id: BR15.9
    statement: A autora de uma ocorrência gerada é a autora da série, mesmo quando outra pessoa abre o mês.
    category: policy
    applies_to: RecurringSeries, Transaction, InstallmentPurchase
    trigger: garantir o mês, ou regravar as parcelas numa edição
    logic: 'é a exceção explícita à regra da U1 de que a autora é a participação de quem registra: as ocorrências geradas levam a participação autora da série, e as parcelas regravadas mantêm a autora da compra, mesmo quando quem abre o mês ou edita é outro membro, ou quando a autora já saiu e aparece como "ex-membro"; essa gravação passa por um caminho restrito no banco; qualquer membro ativo pode encerrar a série'
    violation: não se aplica
    source: FR6.5
  - id: BR16.1
    statement: A pessoa cadastra os seus cartões com nome e dia de fechamento.
    category: validation
    applies_to: Card
    trigger: salvar um cartão
    logic: nome aparado de 1 a 40 caracteres; SE o dia de fechamento não estiver entre 1 e 31 ENTÃO recusa
    violation: '"Informe um nome" ou "Informe um dia entre 1 e 31"'
    source: FR5.1, AC2.11.1, AC2.11.2
  - id: BR16.2
    statement: Cartões são só da pessoa.
    category: authorization
    applies_to: Card
    trigger: qualquer acesso
    logic: só a dona lê, lista, altera ou usa o cartão; para os outros membros, uma parcela aparece como "parcela 3/10", sem o nome do cartão
    violation: NOT_FOUND
    source: FR5.1, T9
  - id: BR16.3
    statement: Um cartão é arquivado, não apagado.
    category: policy
    applies_to: Card
    trigger: arquivar ou restaurar
    logic: arquivar tira o cartão das opções de parcelamento; as compras continuam ligadas a ele e podem ser editadas mantendo-o; restaurar devolve o cartão às opções; mudar o dia de fechamento vale só para compras novas, porque cada compra guarda o dia usado
    violation: não se aplica
    source: R-05 do Domain Design (Q1)
  - id: BR17.1
    statement: Uma despesa pode ser parcelada em 2 a 24 vezes num cartão ativo da pessoa.
    category: validation
    applies_to: InstallmentPurchase
    trigger: registrar com "Parcelar no cartão"
    logic: 'só despesa; 2 a 24 parcelas; cartão ativo da própria pessoa; cada parcela com pelo menos 1 centavo; não combina com "Repetir todo mês"'
    violation: '"Escolha de 2 a 24 parcelas" ou "Escolha um cartão"'
    source: FR5.2
  - id: BR17.2
    statement: O mês da primeira parcela segue o fechamento do cartão.
    category: calculation
    applies_to: InstallmentPurchase
    trigger: registrar ou editar
    logic: 'no registro, o dia de fechamento vem do cartão (getCardClosingDay) e fica guardado na compra; SE o dia da compra for até o dia de fechamento efetivo daquele mês (o menor entre o fechamento e o último dia) ENTÃO a primeira parcela é no mês da compra; SENÃO no mês seguinte; as demais caem uma por mês; cada parcela tem como data o dia da compra no seu mês, ou o último dia em meses mais curtos'
    violation: não se aplica
    source: FR5.3, AC2.12.1, AC2.12.2
  - id: BR17.3
    statement: As parcelas somam exatamente o total.
    category: calculation
    applies_to: InstallmentPurchase
    trigger: registrar ou editar
    logic: cada parcela vale o total dividido pelo número de parcelas, arredondado para baixo em centavos; a última recebe a diferença
    violation: não se aplica
    source: FR5.4, AC2.12.3, NFR5
  - id: BR17.4
    statement: Uma prévia mostra as parcelas antes de registrar.
    category: policy
    applies_to: registro rápido
    trigger: escolher o cartão e o número de parcelas
    logic: '"10 parcelas de R$ 150,00, de nov/2026 a ago/2027"; quando a última difere, "3 parcelas de R$ 33,33 (a última R$ 33,34), de nov/2026 a jan/2027"'
    violation: não se aplica
    source: FR5.6, AC2.12.5
  - id: BR17.5
    statement: Sem cartão, a pessoa cadastra um ali mesmo.
    category: policy
    applies_to: registro rápido
    trigger: escolher "Parcelar no cartão" sem cartão ativo
    logic: abre o cadastro de cartão por cima e volta com tudo o que foi digitado e o cartão novo escolhido
    violation: não se aplica
    source: AC2.12.4
  - id: BR17.6
    statement: Editar uma compra parcelada regrava todas as parcelas.
    category: policy
    applies_to: InstallmentPurchase, Transaction
    trigger: salvar a edição de qualquer parcela
    logic: 'abre a compra inteira; qualquer membro ativo muda total, número de parcelas, data, categoria ou descrição, e o recálculo usa o dia de fechamento guardado na compra; só a dona do cartão troca o cartão, e então o dia guardado passa a ser o do cartão novo; depois da confirmação, apaga e regrava todas as parcelas por BR17.2 e BR17.3, com a autora da compra (BR15.9); um cartão arquivado, ou já apagado pela exclusão da conta da dona, não impede a edição'
    violation: as validações de BR17.1
    source: FR5.7, AC2.13.2
  - id: BR17.7
    statement: Excluir uma compra parcelada exclui todas as parcelas.
    category: policy
    applies_to: InstallmentPurchase, Transaction
    trigger: excluir qualquer parcela
    logic: a confirmação diz quantas parcelas somem; confirmado, apaga a compra e todas as parcelas de todos os meses
    violation: não se aplica
    source: FR5.7, AC2.13.1
  - id: BR18.1
    statement: Apagar um organizador apaga os lançamentos, séries e compras dele.
    category: policy
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: OrganizerDeleted
    logic: apaga tudo do organizador na mesma transação, depois de Categories e antes de Organizers apagar participações; repetir não faz nada
    violation: se falhar, o organizador não é apagado
    source: FR6.6, AC4.7.2, AC6.2.3
  - id: BR18.2
    statement: Excluir a conta apaga os cartões da pessoa.
    category: policy
    applies_to: Card, InstallmentPurchase
    trigger: AccountDeleted
    logic: apaga os cartões; compras em organizadores compartilhados que usavam esses cartões continuam, sem cartão e com as parcelas como estão; os lançamentos, séries e compras da pessoa nos compartilhados continuam apontando para a participação encerrada, que aparece como "ex-membro", e nenhum total muda
    violation: se falhar, a exclusão da conta é desfeita
    source: FR9.2, AC6.2.3
  - id: BR18.3
    statement: Só membro ativo vê ou altera lançamentos, séries e compras.
    category: authorization
    applies_to: Transaction, RecurringSeries, InstallmentPurchase
    trigger: qualquer leitura ou escrita
    logic: quem não é membro ativo recebe NOT_FOUND; todos os membros ativos registram, editam e excluem (FR6.4); testes de não membro em cada tabela
    violation: NOT_FOUND
    source: FR6.4, FR6.8, NFR3
```

## Resumo

| Regra | Em uma frase |
|---|---|
| BR14.1 | Despesa ou receita, com o aviso certo |
| BR14.2 | Data até 12 meses à frente e organizador escolhido |
| BR14.3 | Descrição de até 140 caracteres |
| BR14.4 | Desfazer por 5 segundos |
| BR14.5 | Editar avulso |
| BR14.6 | Excluir com confirmação |
| BR14.7 | Nada duplicado nem perdido |
| BR14.8 | Lista garante o mês e mostra as marcas |
| BR14.9 | Totais e exportação contam tudo pela data |
| BR15.1–BR15.9 | Recorrentes: criar, dia efetivo, só este, este e os próximos, encerrar, garantir o mês, excluir, exportação e autora que saiu |
| BR16.1–BR16.3 | Cartões: cadastro, só da pessoa, arquivar |
| BR17.1–BR17.7 | Parcelados: regras, mês, valores, prévia, cartão na hora, editar e excluir |
| BR18.1–BR18.3 | Limpezas e isolamento |
