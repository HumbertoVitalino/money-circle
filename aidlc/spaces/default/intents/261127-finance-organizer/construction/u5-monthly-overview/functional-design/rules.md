# Regras de Negócio — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** a U5 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e as histórias dela em `unit-of-work-story-map.md` (`unit-of-work-story-map`); US3.1–US3.3, US4.4 e US6.1 de `inception/user-stories/stories.md` (`stories`); FR6.7, FR7.1–FR7.6 e FR9.1 de `inception/requirements-analysis/requirements.md` (`requirements`); o MonthlyOverview em `inception/domain-design/components.md` (`components`); `LedgerPortV1`, `OrganizersPortV1`, `CategoriesPortV1` e `MonthlyOverviewPortV1` em `inception/contract-design/contract-summary.md` (`contract-summary`); as respostas Q1–Q4 de `functional-design-questions.md`. A numeração continua a da U4, que vai até o grupo 18.

```yaml
rules:
  - id: BR19.1
    statement: O saldo do mês é entradas menos saídas, em centavos inteiros.
    category: calculation
    applies_to: MonthSummary
    trigger: abrir o início (T3), o Resumo (T7) ou o seletor
    logic: 'o mês é garantido (ensureMonth da U4) e lido por getMonthTotals; saldo = entradas − saídas; entradas aparecem com "+", saídas com "−" e um saldo negativo com "−", e o sinal nunca depende só da cor; valores em R$ no formato pt-BR'
    violation: não se aplica
    source: FR7.1, NFR5, AC3.1.1
  - id: BR19.2
    statement: O mês é o mês civil de Brasília.
    category: calculation
    applies_to: MonthSummary, MonthlyPoint
    trigger: escolher um mês
    logic: 'um lançamento entra no mês da sua data (occurredOn), que já é a data civil de America/Sao_Paulo; o mês atual é o mês de hoje em São Paulo'
    violation: não se aplica
    source: FR7.6, AC3.1.2
  - id: BR19.3
    statement: Os gastos do mês aparecem por categoria, uma barra para cada categoria com gasto.
    category: calculation
    applies_to: CategoryShare
    trigger: abrir o Resumo
    logic: 'lê getMonthExpensesByCategory e os nomes por getCategoryNames (inclusive arquivadas); cada categoria com gasto maior que zero vira uma barra com nome, valor e percentual, da maior para a menor, e no empate pelo nome; as cinco cores do gráfico se repetem a partir da sexta categoria (Q1); sem nenhum gasto no mês, aparece "Sem gastos neste mês." no lugar do gráfico'
    violation: não se aplica
    source: FR7.2, AC3.2.1, AC3.2.2 (Q1)
  - id: BR19.4
    statement: Os percentuais por categoria são inteiros e somam exatamente 100%, com a sobra em "Outras".
    category: calculation
    applies_to: CategoryShare
    trigger: calcular os gastos por categoria
    logic: 'cada percentual é o gasto da categoria vezes 100 dividido pelo total de saídas do mês, arredondado para baixo, em aritmética inteira; a sobra (100 menos a soma) vai para a categoria de despesa "Outras" do organizador; SE "Outras" não teve gasto no mês e há sobra ENTÃO a barra "Outras" aparece com R$ 0,00 e a sobra como percentual (Q2); SE o organizador não tem categoria de despesa chamada "Outras" ENTÃO a sobra vai para a categoria de maior gasto'
    violation: não se aplica
    source: FR7.2, NFR5, AC3.2.1 (Q2)
  - id: BR19.5
    statement: O Resumo compara os últimos 6 meses até o mês escolhido.
    category: calculation
    applies_to: MonthlyPoint
    trigger: abrir o Resumo
    logic: 'a janela é o mês escolhido e os 5 anteriores, lida por getMonthlyTotals; cada mês é garantido antes da leitura; meses sem nenhum lançamento não entram no gráfico nem na tabela; com um só mês com dados, o gráfico mostra só esse mês; a tabela "Ver tabela" tem os mesmos números do gráfico'
    violation: não se aplica
    source: FR7.3, AC3.3.1, AC3.3.2
  - id: BR19.6
    statement: A pessoa navega entre meses pelas setas, até o mês atual.
    category: policy
    applies_to: MonthNav
    trigger: tocar em "<" ou ">"
    logic: '"<" volta um mês sem limite; ">" avança um mês e fica desabilitada no mês atual; a lista (T5) e o Resumo (T7) usam a mesma navegação; o mês escolhido vai no endereço como YYYY-MM e um mês malformado ou depois do mês atual volta ao mês atual'
    violation: não se aplica
    source: FR7.4, T7
  - id: BR19.7
    statement: O seletor mostra o saldo do mês atual de cada organizador da pessoa.
    category: calculation
    applies_to: OrganizerBalance
    trigger: abrir o seletor
    logic: 'para cada organizador em que a pessoa é membro ativa, o saldo do mês atual por BR19.1, entregue por MonthlyOverviewPortV1.getMonthBalances; organizadores em que ela não é membro ativa ficam de fora em silêncio; escolher um organizador o torna o organizador do registro rápido (U3)'
    violation: não se aplica
    source: FR6.7, AC4.4.1, AC4.4.2
  - id: BR19.8
    statement: A exportação traz todos os lançamentos de todos os organizadores da pessoa.
    category: policy
    applies_to: ExportRow
    trigger: tocar em "Exportar meus dados (CSV)" no Perfil
    logic: 'organizadores: todos em que a pessoa é membro ativa; antes de ler, o mês atual de cada um é garantido (BR15.8 da U4); entram todos os lançamentos gravados, do mais antigo ao mais recente, inclusive parcelas e lançamentos com data futura (Q3); uma linha por lançamento com data, organizador, tipo, categoria, valor, descrição e quem registrou; ordem por data, depois organizador, depois hora do registro'
    violation: não se aplica
    source: FR9.1, AC6.1.1 (Q3)
  - id: BR19.9
    statement: Nenhuma renda entra na exportação.
    category: constraint
    applies_to: ExportRow
    trigger: exportar
    logic: 'o arquivo é montado só com lançamentos (Ledger), nomes de organizadores e participações (Organizers) e nomes de categorias (Categories); MonthlyOverview nunca chama IncomeSplit (ADR-005), então nenhuma coluna ou valor de renda existe no arquivo'
    violation: não se aplica
    source: FR9.1, NFR7, AC6.1.2
  - id: BR19.10
    statement: O arquivo segue o formato do Excel em português.
    category: policy
    applies_to: ExportFile
    trigger: exportar
    logic: 'UTF-8 com marca de ordem de bytes; ponto e vírgula entre colunas; uma linha de cabeçalho "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou"; data dd/mm/aaaa; tipo "Entrada" ou "Saída"; valor em reais com vírgula decimal e sem separador de milhar, negativo nas saídas com o hífen-menos (-150,00) e positivo nas entradas (1234,56), calculado a partir de centavos inteiros; células com ponto e vírgula, aspas ou quebra de linha vão entre aspas, com as aspas internas dobradas; o nome do arquivo não leva nome, email nem organizador (Q4)'
    violation: não se aplica
    source: FR9.1, NFR5, NFR7 (Q4)
  - id: BR19.11
    statement: Texto livre que começa como fórmula aparece como texto na planilha.
    category: constraint
    applies_to: ExportFile
    trigger: exportar
    logic: 'SE uma célula de texto (organizador, categoria, descrição ou quem registrou) começa por "=", "+", "-", "@", tabulação ou retorno de carro ENTÃO recebe um apóstrofo na frente; a coluna de valor é número escrito pelo sistema e não recebe o apóstrofo'
    violation: não se aplica
    source: AC6.1.3, NFR3
  - id: BR19.12
    statement: Só membro ativo lê o resumo e exporta.
    category: authorization
    applies_to: MonthSummary, CategoryShare, MonthlyPoint, OrganizerBalance, ExportRow
    trigger: qualquer leitura
    logic: 'cada leitura passa pelas portas, que conferem membro ativo e devolvem NOT_FOUND a quem não é (FR6.8); o resumo de um organizador de que a pessoa não participa mostra a tela de "não encontrado"; a exportação nunca inclui organizadores de que ela saiu; os autores que já saíram aparecem como "ex-membro"'
    violation: NOT_FOUND
    source: FR6.8, NFR3, AC6.1.1
  - id: BR19.13
    statement: O gráfico por categoria é lido inteiro pelo leitor de tela.
    category: policy
    applies_to: CategoryShare, MonthlyPoint
    trigger: navegar com leitor de tela
    logic: 'cada barra por categoria é lida como "Moradia, R$ 2.000,00, 53%"; o gráfico dos 6 meses tem a tabela equivalente; as cores nunca são a única informação (padrões de entrada e saída, sinais + e −)'
    violation: não se aplica
    source: NFR8, AC3.2.3, FR7.3
  - id: BR19.14
    statement: O início fica utilizável rápido no celular.
    category: policy
    applies_to: MonthSummary
    trigger: abrir o início
    logic: 'o saldo e a lista do mês saem de consultas agregadas e da página da U1 numa única ida ao servidor, para caber em 3 segundos no 4G; o Resumo carrega os totais, as categorias e os 6 meses juntos'
    violation: não se aplica
    source: NFR1, AC3.1.3
```

## Resumo

| Regra | Em uma frase |
|---|---|
| BR19.1 | Saldo = entradas − saídas, com sinais que não dependem da cor |
| BR19.2 | Mês civil de Brasília |
| BR19.3 | Uma barra por categoria com gasto; "Sem gastos neste mês." |
| BR19.4 | Percentuais inteiros que somam 100%, sobra em "Outras" |
| BR19.5 | Últimos 6 meses até o mês escolhido, com tabela |
| BR19.6 | Setas até o mês atual |
| BR19.7 | Saldo do mês atual de cada organizador no seletor |
| BR19.8 | Exporta tudo de todos os organizadores, inclusive o futuro |
| BR19.9 | Nenhuma renda na exportação |
| BR19.10 | CSV no formato do Excel em português |
| BR19.11 | Texto que parece fórmula vira texto |
| BR19.12 | Só membro ativo lê e exporta |
| BR19.13 | Gráfico acessível ao leitor de tela |
| BR19.14 | Início utilizável em 3 segundos no 4G |
