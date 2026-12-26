# Entidades — U3 ("de quem é" e confirmação)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U3;
- `inception/domain-design/components.md` (components): Ledger e IncomeSplit, com ADR-014;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 2, 11 e 12;
- `inception/requirements-analysis/requirements.md` (requirements): FR6.1 a FR6.8 e a premissa sobre parcelas e séries;
- o modelo de hoje: `app.transaction`, `app.recurring_series` e `app.installment_purchase`, com `split_mode` (`src/platform/db/schema.ts`);
- respostas Q1 a Q3 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade do modelo de dados de U3. Valores em dinheiro são sempre centavos inteiros. Meses são `YYYY-MM` e datas são `YYYY-MM-DD`, no fuso America/Sao_Paulo.

```yaml
entities:
  - name: Ownership
    owner_component: Ledger
    status: new
    description: >
      De quem é um gasto de organizador compartilhado. Um domínio de valores só, igual no tipo
      TypeScript, no check do banco, no esquema zod e nas opções da tela (ADR-014).
    attributes:
      - { name: ownership, type: enum, required: false, values: [split, author, member], constraints: "vazio só no organizador Pessoal; obrigatório em todo gasto de organizador compartilhado" }
      - { name: ownerMembershipId, type: identifier, required: false, references: Membership, constraints: "preenchido se e somente se ownership = member; na gravação, participação ativa do mesmo organizador e diferente da de quem lançou" }
      - { name: confirmationStatus, type: enum, required: false, values: [pending, confirmed, refused], constraints: "preenchido se e somente se ownership = member; escrito só pelo banco (BR2.1, BR3.1)" }
      - { name: confirmationAnsweredAt, type: timestamp, required: false, constraints: "quando a situação passou a confirmed ou refused; vazio em pending; escrito só pelo banco" }
    constraints:
      - "Os quatro campos existem em Transaction, RecurringSeries e InstallmentPurchase, com o mesmo check"
      - "split: Dividida, pela Divisão do mês. author: Só de quem lançou, 100%. member: Só de [nome], 100% da participação nomeada depois de confirmado"
      - "O papel authenticated não tem UPDATE em confirmationStatus nem em confirmationAnsweredAt (ADR-014)"
    relationships:
      - { to: Membership, cardinality: "N para 0..1", direction: "o gasto pode nomear uma participação" }

  - name: Transaction
    owner_component: Ledger
    status: changed
    description: O gasto. Troca splitMode pelos campos de Ownership.
    attributes:
      - { name: ownership, type: enum, required: false, values: [split, author, member], constraints: "como Ownership" }
      - { name: ownerMembershipId, type: identifier, required: false, references: Membership, constraints: "como Ownership" }
      - { name: confirmationStatus, type: enum, required: false, values: [pending, confirmed, refused], constraints: "como Ownership" }
      - { name: confirmationAnsweredAt, type: timestamp, required: false, constraints: "como Ownership" }
      - { name: splitMode, type: enum, required: false, values: [split, individual], constraints: "não é mais lido pelo código de U3; o banco o mantém igual a ownership enquanto a coluna existir, para a volta atrás do código (BR8.4); sai numa migração de uma entrega posterior (contrato 12; team.md, Deployment)" }
    constraints:
      - "Ocorrências e parcelas recebem os quatro campos da série ou da compra quando o banco as escreve (BR5.1)"
    relationships:
      - { to: RecurringSeries, cardinality: "N para 0..1", direction: "a ocorrência é de uma série" }
      - { to: InstallmentPurchase, cardinality: "N para 0..1", direction: "a parcela é de uma compra" }

  - name: RecurringSeries
    owner_component: Ledger
    status: changed
    description: A série mensal. Guarda o Ownership que app.ensure_series_month copia para cada ocorrência nova.
    attributes:
      - { name: ownership, type: enum, required: false, values: [split, author, member], constraints: "como Ownership" }
      - { name: ownerMembershipId, type: identifier, required: false, references: Membership, constraints: "como Ownership" }
      - { name: confirmationStatus, type: enum, required: false, values: [pending, confirmed, refused], constraints: "como Ownership" }
      - { name: confirmationAnsweredAt, type: timestamp, required: false, constraints: "como Ownership" }
    relationships:
      - { to: Transaction, cardinality: "1 para N", direction: "a série tem ocorrências" }

  - name: InstallmentPurchase
    owner_component: Ledger
    status: changed
    description: A compra parcelada. Guarda o Ownership que app.write_installments copia para cada parcela.
    attributes:
      - { name: ownership, type: enum, required: false, values: [split, author, member], constraints: "como Ownership" }
      - { name: ownerMembershipId, type: identifier, required: false, references: Membership, constraints: "como Ownership" }
      - { name: confirmationStatus, type: enum, required: false, values: [pending, confirmed, refused], constraints: "como Ownership" }
      - { name: confirmationAnsweredAt, type: timestamp, required: false, constraints: "como Ownership" }
    relationships:
      - { to: Transaction, cardinality: "1 para N", direction: "a compra tem parcelas" }

  - name: ShareInput
    owner_component: Ledger
    status: new
    description: >
      Leitura, sem tabela, do que entra na parte de uma pessoa num gasto (contrato 2,
      getMyShareInputs). Usada pelo PersonalBalance em U4. Nunca traz descrição nem dados de outro
      membro.
    attributes:
      - { name: organizerId, type: identifier, required: true }
      - { name: organizerKind, type: enum, required: true, values: [personal, shared] }
      - { name: month, type: month, required: true, constraints: "o mês de occurredOn (U5 troca pelo mês da fatura nas compras no cartão)" }
      - { name: categoryId, type: identifier, required: true }
      - { name: amountCents, type: integer, required: true, min: 1, max: 999999999 }
      - { name: rule, type: enum, required: true, values: [full, split, zero], constraints: "BR7.4" }
```

## Resumo

- **Novo:** o valor `Ownership` (Dividida, Só de quem lançou, Só de [nome]), com a situação da confirmação, e a leitura `ShareInput`.
- **Mudam:** `Transaction`, `RecurringSeries` e `InstallmentPurchase` ganham os quatro campos de `Ownership`. `splitMode` deixa de ser usado e sai numa entrega posterior.
- **Não mudam:** `Membership` (do Organizers), as categorias e a Divisão congelada.
- **Quem escreve a confirmação:** só o banco, pela função de resposta, pela regra da gravação e pela reação à saída (BR2, BR3 e BR6).
