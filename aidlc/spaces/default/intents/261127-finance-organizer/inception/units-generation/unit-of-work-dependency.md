# Dependências entre Unidades — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- As unidades de `unit-of-work.md`.
- As dependências entre componentes em `inception/domain-design/components.md` e as decisões ADR-003, ADR-005, ADR-007 e ADR-009 de `inception/domain-design/decisions.md`.
- As histórias de `inception/user-stories/stories.md`.
- Os requisitos de `inception/requirements-analysis/requirements.md`.
- As telas de `inception/refined-mockups/mockups.md` e `inception/refined-mockups/interaction-spec.md`.
- As respostas Q5, Q7 e Q9 de `units-generation-questions.md`.

**Como ler:** "A depende de B" quer dizer que o código ou os testes de A precisam do código de B para compilar e passar. Só as dependências reais de código estão registradas (Q5). Este documento descreve o que depende de quê; a ordem de entrega e as prioridades são decididas no Delivery Planning.

## Dependências

| Unidade | Depende de | Por quê |
|---|---|---|
| U1 `u1-walking-skeleton` | — | É a fatia fina e traz o mínimo de cada componente que usa. |
| U2 `u2-categories` | U1 | Usa os componentes Categories e Ledger criados na U1, a regra de participação e o contrato de `OrganizerDeleted`. |
| U3 `u3-organizers` | U1 | Usa Organizers, Account, os contratos dos eventos e a entrada com email criados na U1. |
| U4 `u4-ledger` | U1 | Usa Ledger, Categories, Organizers, o QuickAdd, a TransactionRow, o Perfil, os contratos dos eventos e o SharedKernel criados na U1. |
| U5 `u5-monthly-overview` | U3, U4 | Chama "garantir o mês" e lê os lançamentos com recorrentes e parcelas (U4); mostra o saldo no OrganizerSwitcher e exporta os lançamentos de vários organizadores com os nomes das participações (U3). |
| U6 `u6-income-split` | U3, U4 | Precisa de organizadores com 2 ou mais membros e de `MembershipEnded` (U3); lê o total de despesas divididas depois de "garantir o mês" e acrescenta a escolha dividida/individual em "Mais opções" e na tela de edição (U4). |
| U7 `u7-account` | U2, U3, U4, U6 | O teste de ponta a ponta da exclusão da conta precisa das reações de Categories (U2), Organizers (U3), Ledger e cartões (U4) e IncomeSplit (U6). |

```yaml
units:
  - name: u1-walking-skeleton
    kind: service
    depends_on: []
  - name: u2-categories
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u3-organizers
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u4-ledger
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u5-monthly-overview
    kind: service
    depends_on: [u3-organizers, u4-ledger]
  - name: u6-income-split
    kind: service
    depends_on: [u3-organizers, u4-ledger]
  - name: u7-account
    kind: service
    depends_on: [u2-categories, u3-organizers, u4-ledger, u6-income-split]
```

```mermaid
flowchart TD
    U1["U1 u1-walking-skeleton"]
    U2["U2 u2-categories"]
    U3["U3 u3-organizers"]
    U4["U4 u4-ledger"]
    U5["U5 u5-monthly-overview"]
    U6["U6 u6-income-split"]
    U7["U7 u7-account"]

    U2 --> U1
    U3 --> U1
    U4 --> U1
    U5 --> U3
    U5 --> U4
    U6 --> U3
    U6 --> U4
    U7 --> U2
    U7 --> U3
    U7 --> U4
    U7 --> U6
```

<!-- Text fallback: as setas apontam de quem depende para a unidade de que depende. U2, U3 e U4 dependem de U1. U5 e U6 dependem de U3 e U4. U7 depende de U2, U3, U4 e U6. Não há ciclos. -->

## Pontos de integração

Todas as unidades rodam na mesma aplicação (Q6). Elas se integram de três formas:

- **Chamadas diretas aos casos de uso**, no mesmo processo, de um componente mais acima para um mais abaixo no grafo (ADR-009).
- **Eventos de domínio** publicados por um componente e assinados por outros. Os contratos nascem na U1, e a entrega confiável fica para o NFR Design.
- **O mesmo banco**, com tabelas próprias por componente. As políticas de Row Level Security de todas as tabelas consultam a participação ativa de Organizers.

| De | Para | Integração | Forma |
|---|---|---|---|
| U2 | U1 | Lê as contagens de uso por categoria numa leitura que a U2 acrescenta ao Ledger; a RecordArea as entrega à regra de ordem de Categories, sem ciclo (ADR-007) | chamada direta |
| U2 | U3 | Apaga as categorias ao receber `OrganizerDeleted`, publicado pela U3 (o contrato vem da U1) | evento |
| U3 | U1 | Cria organizadores, participações e convites sobre o componente Organizers da U1; assina `AccountDeleted` | chamada direta e evento |
| U4 | U1 | Registra, edita e exclui lançamentos sobre o Ledger da U1; confere a categoria em Categories e a participação em Organizers | chamada direta |
| U4 | U3 | Apaga lançamentos, séries e compras ao receber `OrganizerDeleted`, publicado pela U3 (o contrato vem da U1) | evento |
| U5 | U4 | Chama "garantir o mês" antes de ler; lê lançamentos e agregados do mês | chamada direta |
| U5 | U3 | Lista os organizadores da pessoa e os nomes das participações; mostra o saldo no OrganizerSwitcher | chamada direta |
| U6 | U3 | Lista os membros ativos; assina `MembershipEnded` e `OrganizerDeleted` | chamada direta e evento |
| U6 | U4 | Chama "garantir o mês" e lê o total de despesas divididas; acrescenta a escolha dividida/individual ao QuickAdd e à tela de edição | chamada direta |
| U7 | U2, U3, U4, U6 | Publica `AccountDeleted`; o teste de ponta a ponta confere as reações de todos os componentes | evento |

**Eventos e quem reage a cada um (Q7):**

| Evento | Publicado por | Reações |
|---|---|---|
| `AccountActivated` | Account (U1) | Organizers cria o espaço pessoal (U1) |
| `OrganizerCreated` | Organizers (U1 no espaço pessoal, U3 nos compartilhados) | Categories cria a lista padrão (U1) |
| `AccountDeleted` | Account (U7) | Organizers: ex-membro, posse e espaço pessoal (U3); Ledger: cartões da pessoa (U4) |
| `MembershipEnded` | Organizers (U3) | IncomeSplit: renda e preferência da participação (U6) |
| `OrganizerDeleted` | Organizers (U3) | Categories (U2); Ledger: lançamentos, séries e compras (U4); IncomeSplit: rendas e preferências (U6) |

## Desenvolvimento em paralelo

Unidades sem caminho entre si no grafo podem ser feitas ao mesmo tempo, cada uma na sua cópia do projeto:

- **U2, U3 e U4:** dependem só da U1, e nenhuma delas depende das outras.
- **U5 e U6:** dependem de U3 e U4, mas não uma da outra.
- **U2 com U5 ou U6:** a U2 não tem caminho com nenhuma das duas.

Há várias ordens válidas que respeitam o grafo. A escolha entre elas é do Delivery Planning.

**Cuidado ao fazer em paralelo:**
- **Arquivos compartilhados:** U2, U3, U4 e U6 acrescentam partes ao QuickAdd, à TransactionRow, à tela de edição ou ao Perfil. Feitas ao mesmo tempo, essas partes se juntam ao integrar em `develop`, e o conflito pode precisar de ajuste manual.
- **Testes de cada unidade:** cada unidade passa os próprios testes só com o código dela, o das unidades de que depende e o projeto como está. Por isso a U4 cria um segundo organizador direto nas tabelas nos testes de "Hoje · Casa", sem depender da U3.

## Fatia fina

**Primeira unidade:** a U1 é a única unidade sem dependências e, portanto, a primeira em qualquer ordem que respeite o grafo.

**O que ela leva para rodar sozinha:**
- o mínimo de Account (cadastro e entrada com email);
- o mínimo de Organizers (espaço pessoal e regra de participação);
- o mínimo de Categories (lista padrão);
- o mínimo de Ledger (registrar e listar);
- o SharedKernel e a UiKit que essas telas usam;
- a publicação na Vercel com o banco em São Paulo.

Com isso, uma pessoa cria conta, entra, registra um gasto e o vê na lista sem nenhuma outra unidade. O Delivery Planning confirma a demonstração esperada e a conferência integrada que aprovam a fatia.
