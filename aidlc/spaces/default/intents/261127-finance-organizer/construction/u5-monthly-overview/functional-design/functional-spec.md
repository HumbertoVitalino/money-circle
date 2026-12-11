# Especificação Funcional — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements`, `components` e `contract-summary`.
- As telas T3, T5, T7 e T13 de `inception/refined-mockups/`.
- `entities.md`, `rules.md` e as respostas Q1–Q4.

**Histórias desta unidade:** US3.1 (saldo do mês), US3.2 (gastos por categoria), US3.3 (últimos 6 meses), US6.1 (exportar) e a parte da U5 em US4.4 (saldo no seletor), todas em `stories.md`.

## Fluxos

### F1. Saldo do mês no início (T3)

1. Ao abrir o início, o mês atual do organizador escolhido é garantido (U4).
2. O BalanceCard mostra o saldo, "+ entradas" e "− saídas" do mês (BR19.1, BR19.2).
3. Abaixo, a lista do mês da U1, com as marcas da U4.
4. Tudo chega numa única ida ao servidor (BR19.14).

### F2. Resumo (T7)

1. A aba Resumo aparece no Pessoal e nos compartilhados.
2. Abre no mês escolhido na navegação, ou no mês atual (BR19.6).
3. Os seis meses da janela são garantidos e lidos juntos com os totais e as categorias (BR19.5, BR19.14).
4. O topo é o BalanceCard do mês (BR19.1).
5. "Por categoria": uma barra para cada categoria com gasto, da maior para a menor, com nome, valor e percentual (BR19.3, BR19.4, BR19.13). Sem gasto, aparece "Sem gastos neste mês.".
6. "Por mês, últimos 6": entradas e saídas dos meses com dados, e "Ver tabela" com os mesmos números (BR19.5, BR19.13).
7. Em falha, o Resumo mostra "Não foi possível carregar. Tentar de novo." no lugar dos gráficos, como a lista da U1.

### F3. Navegar entre meses

1. "<" e ">" mudam o mês do Resumo e da lista ao mesmo tempo (BR19.6).
2. ">" fica desabilitada no mês atual.
3. O mês fica no endereço, para voltar e recarregar no mesmo mês.

### F4. Saldo no seletor (US4.4)

1. Ao abrir o seletor da U3, ele pede os saldos por meio do ponto de extensão do saldo (contrato 8).
2. MonthlyOverview devolve o saldo do mês atual de cada organizador em que a pessoa é membro ativa (BR19.7).
3. Um saldo negativo aparece com "−".
4. Se os saldos falharem, o seletor continua funcionando sem eles.

### F5. Exportar meus dados (T13)

1. No Perfil, "Exportar meus dados (CSV)" é o primeiro item.
2. Ao tocar, o servidor:
   - lista os organizadores em que a pessoa é membro ativa;
   - garante o mês atual de cada um (BR19.8);
   - lê os lançamentos, os nomes das categorias e os rótulos dos autores.
3. O servidor monta o arquivo no formato de BR19.10, com o tratamento de fórmulas de BR19.11 e sem renda (BR19.9).
4. O navegador baixa o arquivo `orcabeto-lancamentos-AAAA-MM-DD.csv`, com a data do dia.
5. Sem nenhum lançamento, o arquivo traz só o cabeçalho.
6. Em falha, o Perfil mostra "Não foi possível exportar. Tentar de novo.".

## Estados

O Resumo tem quatro estados por mês:

```mermaid
stateDiagram-v2
    [*] --> Carregando: abrir ou trocar de mês
    Carregando --> ComDados: há lançamentos
    Carregando --> SemGastos: nenhuma saída no mês
    Carregando --> Falha: erro ao ler
    Falha --> Carregando: "Tentar de novo"
    ComDados --> Carregando: "<" ou ">"
    SemGastos --> Carregando: "<" ou ">"
```

Em texto: o Resumo carrega o mês, mostra os dados, "Sem gastos neste mês." ou a falha com "Tentar de novo", e volta a carregar ao trocar de mês.

## Relações entre os modelos de leitura (derivado de `entities.md`)

```mermaid
erDiagram
    MonthSummary ||--o{ CategoryShare : "detalha as saídas"
    MonthSummary ||--o{ MonthlyPoint : "janela de 6 meses"
    OrganizerBalance }o--|| MonthSummary : "mês atual"
    ExportRow }o--|| MonthSummary : "lançamentos lidos"
```

Em texto: o resumo de um mês tem as categorias com gasto e a janela de 6 meses; o saldo do seletor é o resumo do mês atual; as linhas da exportação são os lançamentos de todos os meses. Nada disso é guardado.

## Resumo das regras (derivado de `rules.md`)

- **Totais:** BR19.1, BR19.2 e BR19.14.
- **Categorias:** BR19.3, BR19.4 e BR19.13.
- **6 meses e navegação:** BR19.5 e BR19.6.
- **Seletor:** BR19.7.
- **Exportação:** BR19.8 a BR19.11.
- **Isolamento:** BR19.12.

## Portas que a U5 entrega e usa

- **Entrega `MonthlyOverviewPortV1.getMonthBalances`** para o seletor (contrato 6).
- **Usa:**
  - de `LedgerPortV1`: `ensureMonth`, `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals` e `listTransactionsForExport`;
  - de `OrganizersPortV1`: `listMyOrganizers` e `getMembershipLabels`;
  - de `CategoriesPortV1`: `getCategoryNames`.
- **Nunca chama** IncomeSplit (ADR-005).

## Pontos para o NFR Design

1. **Intervalo da exportação:** a U4 recusa, em `listTransactionsForExport`, intervalos de 120 meses ou mais. A exportação precisa ler em janelas menores, do primeiro ao último mês com lançamento. Saber esses meses pede uma leitura pequena a mais no Ledger, uma operação nova em `LedgerPortV1` (mudança que acrescenta, permitida pelas regras do contrato), ou outra forma de achar os limites.
2. **Saldo no seletor com muitos organizadores:** garantir o mês e somar para cada organizador precisa caber na meta do seletor da U3 (NFR1.8, 300 ms com 20 organizadores); uma consulta agrupada por organizador pode ser necessária.
3. **Tamanho da exportação:** medir o tempo com muitos lançamentos e decidir se o arquivo é gerado em partes, dentro do tempo máximo da Vercel no plano gratuito.
4. **Registros e métricas:** códigos novos para o Resumo, o seletor e a exportação, sem valores nem nomes (NFR13).

## Fora desta unidade

- A renda, as cotas e a aba Divisão (U6).
- A lista do mês e as marcas (U1 e U4); a U5 só acrescenta a navegação compartilhada e o BalanceCard.
- Exportar em outros formatos ou escolher período.

## Suposições

- **"Outras"** é a categoria de despesa com esse nome no organizador, a padrão criada pela U1. Se a pessoa a renomeou, a sobra vai para a categoria de maior gasto (BR19.4).
- **Meses sem lançamento** ficam de fora do gráfico e da tabela dos 6 meses, como AC3.3.2 descreve.
- **Valor no CSV:** usa o hífen-menos comum (-150,00), para o Excel ler como número; na tela, o sinal continua sendo "−".
- **Nome do arquivo:** leva só a data do dia, sem nome, email nem organizador (NFR7).
