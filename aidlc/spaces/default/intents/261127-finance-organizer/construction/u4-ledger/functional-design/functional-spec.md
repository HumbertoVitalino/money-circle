# Especificação Funcional — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

**Entradas:**
- `unit-of-work`, `unit-of-work-story-map`, `stories`, `requirements`, `components` e `contract-summary`.
- As telas T4, T5, T6, T9, T11 e T13 de `inception/refined-mockups/`.
- `entities.md`, `rules.md` e as respostas Q1–Q4.

**Histórias desta unidade:** US2.2 (receita), US2.3 (data, descrição e organizador), US2.4 (desfazer), US2.5 (editar e excluir), US2.6 (não perder nem duplicar), US2.9 e US2.10 (recorrentes), US2.11 (cartões), US2.12 e US2.13 (parcelados), e a parte da U4 em US3.4 (marcas na lista), US4.7 (limpeza ao apagar organizador) e US6.2 (cartões e dados do Pessoal).

## Fluxos

### F1. Registro completo (T4)

1. O registro abre com "Saída", a data de hoje e o último organizador usado.
2. A pessoa pode trocar para "Entrada" (BR14.1) e tocar em "Hoje · Casa" para mudar a data e o organizador (BR14.2).
3. "Mais opções" mostra:
   - a descrição (BR14.3);
   - "Repetir todo mês" (BR15.1);
   - "Parcelar no cartão", só em "Saída" (BR17.1).
4. Ao parcelar, a pessoa escolhe o cartão e o número de parcelas. Aparece a prévia (BR17.4). Sem cartão, o cadastro abre por cima (BR17.5).
5. "Registrar" mostra "Salvando…" (BR14.7) e, no sucesso, fecha com o aviso e "Desfazer" por 5 segundos (BR14.4).
6. Em falha, o formulário continua preenchido com "Tentar de novo" (BR14.7).

### F2. Desfazer

1. "Desfazer" no aviso apaga o que foi registrado (BR14.4).
2. A lista e os totais voltam ao estado anterior.
3. Passado o prazo, o aviso some.

### F3. Editar e excluir (T6)

1. Tocar num lançamento abre a edição.
2. **Avulso:** BR14.5 e BR14.6.
3. **Ocorrência de recorrente:** ao salvar, pergunta "só este mês" ou "este e os próximos" (BR15.3, BR15.4). Ao excluir, pergunta o mesmo (BR15.7).
4. **Parcela:** abre a compra inteira. Editar segue BR17.6; excluir segue BR17.7.
5. **Sair com mudanças** pergunta "Descartar alterações?".

### F4. Garantir o mês

Antes da lista do mês (T5), do resumo e da divisão (U5, U6), o mês é garantido (BR15.6). Antes da exportação, garante-se o mês atual de cada organizador (BR15.8).

### F5. Lançamentos recorrentes (T11)

1. No Perfil, "Lançamentos recorrentes" lista as séries ativas do organizador atual, ou seja, sem fim ou com fim depois do mês atual: valor, categoria, dia, mês de início e, quando houver, o mês de fim.
2. "Encerrar" pede o mês a partir do qual a série para (BR15.5).

### F6. Cartões (T9)

1. No Perfil, "Cartões" lista os cartões ativos e, numa seção recolhida, os arquivados.
2. Criar e renomear seguem BR16.1. Arquivar e restaurar seguem BR16.3.
3. Só a própria pessoa vê a tela (BR16.2).

### F7. Reações

- **`OrganizerDeleted`:** BR18.1, depois de Categories e com a dona ainda ativa, como a U2 e a U3 combinaram.
- **`AccountDeleted`:** BR18.2. Os dados do Pessoal saem pela reação a `OrganizerDeleted`, que Organizers publica.

A U4 testa as duas publicando os eventos pelo mecanismo da U1.

## Estados

**Série recorrente:**

```mermaid
stateDiagram-v2
    [*] --> Ativa: registrar com "Repetir todo mês"
    Ativa --> Ativa: garantir o mês (grava ocorrências)
    Ativa --> Encerrada: encerrar, excluir "este e os próximos" ou editar "este e os próximos"
    Encerrada --> [*]: organizador apagado
```

Em texto: a série nasce ativa, grava uma ocorrência por mês quando o mês é garantido, e se encerra num mês; editar "este e os próximos" encerra a série e começa outra.

**Cartão:**

```mermaid
stateDiagram-v2
    [*] --> Ativo: cadastrar
    Ativo --> Arquivado: arquivar
    Arquivado --> Ativo: restaurar
    Ativo --> [*]: excluir a conta
    Arquivado --> [*]: excluir a conta
```

Em texto: um cartão é ativo ou arquivado, e só deixa de existir quando a dona exclui a conta.

## Relações entre entidades (derivado de `entities.md`)

```mermaid
erDiagram
    RecurringSeries ||--o{ Transaction : "ocorrências"
    InstallmentPurchase ||--|{ Transaction : "parcelas"
    Card ||--o{ InstallmentPurchase : "usado em"
    Membership ||--o{ Transaction : "autora"
    Category ||--o{ Transaction : "classifica"
```

Em texto: uma série tem ocorrências; uma compra tem de 2 a 24 parcelas; um cartão é usado em compras; cada lançamento tem uma participação autora e uma categoria.

## Resumo das regras (derivado de `rules.md`)

- **Registro completo:** BR14.1–BR14.9.
- **Recorrentes:** BR15.1–BR15.9.
- **Cartões:** BR16.1–BR16.3.
- **Parcelados:** BR17.1–BR17.7.
- **Limpezas e isolamento:** BR18.1–BR18.3.

## Portas que a U4 entrega

- **`LedgerPortV1`:** `ensureMonth`, `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals`, `listTransactionsForExport` (com `recurring` e `installment` preenchidos) e `getSplitExpensesTotal`, este último sempre 0 até a U6 trazer a marca de divisão.
- **`AccountPortV1`:** `listMyCards` e `getCardClosingDay` (só cartões ativos são oferecidos no registro; uma compra existente aceita o cartão arquivado).

## Pontos para o NFR Design

1. **Apagar sem privilégio de apagar:** o papel `authenticated` não apaga lançamentos (U1). Excluir, desfazer, encerrar, editar parcelados e as limpezas precisam de regras de acesso de apagar por membro ativo ou de funções restritas, como a U2 e a U3.
2. **Autora diferente de quem grava (BR15.9):** a política de inserção da U1 exige a própria participação como autora. As ocorrências geradas e as parcelas regravadas passam por uma função restrita que copia a autora da série ou da compra, só para membro ativo do organizador.
3. **Garantir o mês ao mesmo tempo:** a unicidade de série e mês, mais o avanço do último mês gravado numa única instrução.
4. **Tempo de garantir o mês:** no máximo 25 ocorrências por série numa chamada (BR15.6); medir com muitas séries.
5. **Tempo de apagar um organizador grande:** o desenho da U3 mediu 5 s com 5.000 lançamentos apagados à mão; a U4 mede com o assinante real.

## Fora desta unidade

- A marca e a escolha "Dividida / Individual" (U6). A U4 já garante que a ocorrência copia o que a série guarda (BR15.1), então, quando a U6 guardar a marca na série, um recorrente dividido continua dividido (AC2.9.3).
- O resumo, os 6 meses e a exportação pela tela (U5).
- O vencimento da fatura e qualquer controle de fatura.

## Suposições

- Tipo e organizador de um lançamento não mudam depois de criado.
- Uma série continua depois que a autora deixa o organizador, e as ocorrências geradas levam a autora da série (BR15.9).
- `occurrenceMonth` em `Transaction`, `archivedAt` em `Card`, `closingDayUsed` em `InstallmentPurchase` e `idempotencyKey` em `RecurringSeries` e `InstallmentPurchase` são elementos novos, pedidos pelas regras BR15.6, BR16.3, BR17.6 e BR14.7.
- A exclusão da conta não reescreve lançamentos: os de compartilhados aparecem como "ex-membro" pela regra da U3 (AC6.2.2).
- Desfazer vale até 10 segundos no servidor, para cobrir o atraso da rede sobre os 5 segundos do aviso.
