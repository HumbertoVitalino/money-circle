# Especificação Funcional — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements`, `components` e `contract-summary`.
- As telas T4, T5, T6 e T8 de `inception/refined-mockups/`.
- `entities.md`, `rules.md` e as respostas Q1–Q3.

**Histórias desta unidade:**
- US5.1 a US5.6, de `stories.md`;
- a parte da U6 em US3.4 (a marca na lista);
- a parte da U6 em US4.5 a US4.7 e em US6.2 (as limpezas).

## Fluxos

### F1. Informar a renda (T8, IncomeDialog)

1. Na aba Divisão, "Informar" ou "Editar" abre o diálogo do mês escolhido.
2. O campo vem com a renda do mês, ou com a do mês anterior como sugestão (BR20.4).
3. A pessoa escolhe a visibilidade, "Só a proporção" ou "O valor" (BR20.5). Com 2 membros, aparece o aviso de dedução.
4. Na primeira renda no organizador, a caixa de concordância é obrigatória (BR20.6).
5. Num mês passado com divisão calculada, aparece "As cotas de outubro vão mudar" antes de salvar (BR20.11).
6. "Salvar" fica desabilitado com R$ 0,00 (BR20.3).
7. Em falha, o diálogo mantém o que foi digitado, com "Tentar de novo".

### F2. Ver a Divisão do mês (T8)

1. A aba aparece com 2 ou mais membros ativos (BR20.1).
2. O mês muda pela navegação da U5.
3. O cartão "Sua renda de novembro" mostra o valor ou "não informada".
4. O estado do mês é o primeiro que vale, nesta ordem (BR20.10):
   1. **Congelado:** mostra as cotas guardadas, com "Divisão guardada quando Ana saiu" ou o texto do motivo (BR20.9).
   2. **Falta alguém:** mostra "Falta a renda de dezembro de Ana" e nenhuma cota.
   3. **Sem despesa dividida:** todos informaram e o total dividido é zero; mostra as proporções e "Nenhuma despesa dividida neste mês.", sem cotas.
   4. **Completo:** uma linha por membro, com avatar, rótulo, renda ("informada" ou o valor), proporção e cota (BR20.8, BR20.12).

### F3. Marcar dividida ou individual (T4, T6)

1. Em "Mais opções" do registro e na edição, a seção "Dividida / Individual" aparece só em despesa de organizador com 2 ou mais membros ativos, com "Dividida" marcada (BR20.7).
2. Recorrentes e parcelados passam a marca às ocorrências e às parcelas.
3. A lista mostra a marca "dividida" ou "individual" (T5).

### F4. Aviso de renda pendente

Dentro do organizador, enquanto falta a renda do mês atual de alguém, a faixa "Ana ainda não informou a renda de dezembro" aparece para todos os membros (BR20.10). Não há aviso fora do produto.

### F5. Reações

- **`MembershipEnded`** (sair, remoção, exclusão da conta): congela os meses fechados e apaga a renda e a preferência da participação (BR20.9, BR20.13).
  - Quando o evento chega, a participação já está encerrada e quem chama pode ser o próprio ex-membro (sair, excluir a conta). Por isso o congelamento não passa pelas portas, que exigem membro ativo.
  - Ele roda num caminho restrito do banco, dentro da mesma transação, e só aceita a participação encerrada nessa transação.
  - Esse caminho lê as rendas do organizador e o total dividido de cada mês, grava os congelados e só então apaga a renda de quem saiu.
- **`OrganizerDeleted`:** apaga rendas, preferências e congelados do organizador, junto com as reações de Categories e Ledger (BR20.13).

A U6 testa as duas reações publicando os eventos pelo mecanismo da U1.

### F6. Retirar o consentimento

Na aba Divisão, "Parar de usar minha renda" pede confirmação. Depois congela os meses fechados e apaga as rendas e a preferência da pessoa naquele organizador (BR20.6). Ela volta a aparecer como "falta" nos meses abertos.

## Estados

**Divisão de um mês:**

```mermaid
stateDiagram-v2
    [*] --> Falta: algum membro sem renda
    Falta --> Completo: a última renda chega
    Completo --> Falta: entra um membro novo
    Completo --> Congelado: um membro sai ou retira o consentimento
    Completo --> Completo: renda alterada com aviso
    Congelado --> [*]: organizador apagado
```

Em texto: um mês começa com renda faltando e fica completo quando todos informam. Volta a faltar se entra alguém novo. Fica congelado quando um membro sai estando o mês completo, e então não muda mais.

## Relações entre entidades (derivado de `entities.md`)

```mermaid
erDiagram
    Membership ||--o{ MonthlyIncome : "informa"
    Membership ||--o| IncomeSharingSettings : "escolhe"
    SplitSnapshot ||--|{ SplitSnapshotShare : "cotas"
    Membership ||--o{ SplitSnapshotShare : "teve"
```

Em texto: cada participação informa rendas mensais e tem no máximo uma preferência; um mês congelado tem uma cota por membro daquele momento.

## Resumo das regras (derivado de `rules.md`)

- **Quem participa:** BR20.1 e BR20.2.
- **Renda:** BR20.3 a BR20.6 e BR20.11.
- **Marca:** BR20.7.
- **Cálculo:** BR20.8 a BR20.10 e BR20.14.
- **Privacidade e limpezas:** BR20.12 e BR20.13.

## Portas que a U6 usa e entrega

- **Usa:**
  - `OrganizersPortV1`: `requireActiveMembership`, `listActiveMembers` e `getMembershipLabels`;
  - `LedgerPortV1`: `ensureMonth` e `getSplitExpensesTotal`, que a U6 passa a calcular de verdade com `splitMode`.
- **Entrega:** a marca em `TransactionViewV1.splitMode`, as seções "split-mode" do formulário e a marca "split" na lista, pelos pontos de extensão do contrato 8.
- **Nunca é chamada** pela U5 (ADR-005).

## Pontos para o NFR Design

1. **Caminho restrito das rendas:** a forma do acesso que lê as rendas do organizador só para o cálculo, sem deixar a renda escondida sair do banco.
2. **Congelar na mesma transação de `MembershipEnded`:** o caminho restrito de BR20.9 lê as rendas e o total dividido sem exigir membro ativo de quem chama. A leitura do total dividido por mês é do Ledger (uma função restrita do Ledger que o congelamento chama), para nenhum componente ler as tabelas do outro.
3. **Lançamentos existentes:** as despesas de compartilhados gravadas antes da U6 recebem "dividida" como padrão na migração.
4. **Consulta da métrica (BR20.14):** uma consulta de operação, só de leitura, que devolve a quantidade de organizadores.

## Fora desta unidade

- Notificação fora do produto (FR8.2 só dentro do produto).
- Divisão por outros critérios que não a renda.
- Acertos ou pagamentos entre membros.

## Suposições

- **Proporção:** aparece com uma casa decimal (60,0%); a cota é sempre exata em centavos.
- **Edição da marca:** quem edita uma despesa (qualquer membro ativo, pela regra de edição da U4) também pode trocar a marca.
- **Proporções no congelado:** com 2 pessoas, quem fica pode deduzir a renda de quem saiu a partir da própria renda e da proporção guardada. É a mesma dedução que o aviso de BR20.5 já explica enquanto os dois são membros; o congelado não guarda nenhum valor de renda e não aumenta o que se pode deduzir.
- **Retirar o consentimento** tem o mesmo efeito de sair para os meses fechados: eles são congelados antes de apagar.
- **Ex-membro no congelado:** é mostrado pelo rótulo de `getMembershipLabels`, sem nome.
