# Dependências entre Unidades

**Entradas:**
- `unit-of-work.md`;
- `inception/domain-design/components.md` (components), com as dependências entre componentes;
- `inception/domain-design/decisions.md` (decisions), em especial ADR-012, ADR-013, ADR-015 e ADR-018;
- `inception/user-stories/stories.md` (stories), com o campo "Depende de" de cada história.

Uma unidade depende de outra quando o código ou os testes dela precisam do código da outra. Este documento descreve só a topologia. A ordem de entrega e as prioridades ficam para o Planejamento de Entrega.

## Grafo

```mermaid
flowchart TD
  U1["U1 u1-thin-slice"]
  U2["U2 u2-personal-income"]
  U3["U3 u3-expense-ownership"]
  U4["U4 u4-personal-balance"]
  U5["U5 u5-shared-cards"]
  U6["U6 u6-savings"]
  U7["U7 u7-benefits"]
  U2 --> U1
  U3 --> U1
  U4 --> U2
  U4 --> U3
  U5 --> U3
  U5 --> U4
  U6 --> U4
  U7 --> U3
  U7 --> U4
```

Texto alternativo: a seta vai de quem depende para quem é dependido.
- U2 e U3 dependem de U1.
- U4 depende de U2 e U3.
- U5 depende de U3 e U4.
- U6 depende de U4.
- U7 depende de U3 e U4.

Não há ciclos.

## Arestas e motivos

| Unidade | Depende de | Por quê |
|---|---|---|
| U1 | — | É a fatia fina: cria o PersonalIncome e muda a Divisão sobre o produto que já existe |
| U2 | U1 | Ajustes e entradas avulsas são do PersonalIncome criado em U1; o congelamento com ajuste muda o `app.freeze_split_on_exit` que U1 trocou |
| U3 | U1 | O `app.month_split` que U3 muda (só `split`) é o que U1 reescreveu; a migração de `ownership` parte do `kind` só de gasto deixado por U1 |
| U4 | U2, U3 | O saldo soma as entradas do mês (fontes, ajustes e avulsas, de U1 e U2) e a minha parte por "de quem é" e confirmação (U3); as Pendências leem confirmações e recusados de U3 |
| U5 | U3, U4 | A compra no cartão leva o "de quem é" e a confirmação (U3); a compra conta no saldo pelo mês da fatura, regra que U5 acrescenta ao PersonalBalance (U4); os convites entram na tela de Pendências (U4) |
| U6 | U4 | U4 entrega o saldo com aplicações e resgates em zero; U6 liga a `SavingsPortV1` ao PersonalBalance, e as caixinhas entram na fórmula do saldo e no patrimônio total (U4) |
| U7 | U3, U4 | O gasto pago com benefício é sempre Só minha (`author`, de U3) e conta zero no saldo, regra que U7 acrescenta ao PersonalBalance (U4); o aceite dos textos novos vem antes das boas-vindas (U4) |

U1 é a base de todas, direta ou indiretamente. Isso aparece no grafo pelas arestas U2 → U1 e U3 → U1.

## Pontos de integração

| Entre | Como | O que passa |
|---|---|---|
| U1 → IncomeSplit | Funções restritas do banco (`app.month_split`, `app.freeze_split_on_exit`) | A renda das fontes no mês, só dentro do banco (ADR-016) |
| U2 → U1 | Tabelas e porta do PersonalIncome | Ajustes e entradas avulsas na mesma porta `PersonalIncomePortV1` |
| U3 → Ledger | Colunas e funções do Ledger | `ownership`, `confirmationStatus`, `app.answer_expense_confirmation`, cópia nas séries e parcelas |
| U4 → U1, U2 | `PersonalIncomePortV1` | Entradas do mês da própria pessoa |
| U4 → U3 | `LedgerPortV2` (nasce em U1; U3 acrescenta o "de quem é") | Gastos do mês com "de quem é" e confirmação; pendências e recusados |
| U4 → IncomeSplit | Porta pública nova do IncomeSplit | Cotas da pessoa e Divisões em espera, sem renda |
| U5 → U3 | `CardsPortV1` chamado pelo Ledger | Fechamento e permissão de uso ao registrar a compra |
| U5 → U4 | Domínio do PersonalBalance e tela de Pendências | Mês da fatura na minha parte; convites de cartão |
| U6 → U4 | `SavingsPortV1` | Aplicações, resgates e valor das caixinhas |
| U7 → U3 | Gatilho do banco em `transaction` e `recurring_series` | `paidWithBenefitId` só com `author` e sem cartão (ADR-015) |
| U7 → U4 | Domínio do PersonalBalance; aceite antes das boas-vindas | Gasto com benefício conta zero; ordem aceite, boas-vindas e painel |
| Todas | Barramento de eventos e `catalog.asyncapi.yaml` | Reação a `AccountDeleted` na ordem do ADR-018 |

## Unidades sem aresta entre si

Topologia apenas; a ordem de entrega e o que fazer ao mesmo tempo ficam para o Planejamento de Entrega.
- **U2 e U3** não têm aresta entre si.
- **U5, U6 e U7** não têm aresta entre si.

**Arquivos que mais de uma unidade muda** (conflito possível se feitas ao mesmo tempo):
- U5 e U7 mudam o domínio do PersonalBalance (mês da fatura e gasto com benefício) e o registro rápido (cartão e "Pago com").
- Toda unidade acrescenta assinantes a `AccountDeleted` e mexe no mesmo teste de ordem.

## Fatia fina

U1 é a primeira unidade em qualquer ordem válida, porque não depende de nenhuma e todas dependem dela, direta ou indiretamente. Ela roda sozinha sobre o produto que já existe:
- a pessoa informa as fontes no Perfil;
- a Divisão de um organizador compartilhado passa a usar essa renda;
- a migração retira a renda por vínculo e as entradas, e o registro rápido passa a oferecer só gasto, na mesma entrega;
- tudo é publicado em homologação e conferido ponta a ponta.

Nada em U1 precisa de U2 a U7: o painel, o saldo e o "de quem é" continuam como hoje até as unidades deles chegarem. A única lacuna aceita é o ajuste de um mês e a entrada avulsa, que chegam em U2 (`unit-of-work.md`, U1).

## Bloco de arestas

```yaml
units:
  - name: u1-thin-slice
    kind: service
    depends_on: []
  - name: u2-personal-income
    kind: service
    depends_on: [u1-thin-slice]
  - name: u3-expense-ownership
    kind: service
    depends_on: [u1-thin-slice]
  - name: u4-personal-balance
    kind: service
    depends_on: [u2-personal-income, u3-expense-ownership]
  - name: u5-shared-cards
    kind: service
    depends_on: [u3-expense-ownership, u4-personal-balance]
  - name: u6-savings
    kind: service
    depends_on: [u4-personal-balance]
  - name: u7-benefits
    kind: service
    depends_on: [u3-expense-ownership, u4-personal-balance]
```
