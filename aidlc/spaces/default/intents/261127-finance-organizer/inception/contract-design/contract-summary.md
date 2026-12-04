# Contratos — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Unidades e tipos: `inception/units-generation/unit-of-work.md` (U1–U7, todas `service`, publicadas na mesma aplicação).
- Dependências e eventos: `inception/units-generation/unit-of-work-dependency.md` (o grafo, os pontos de integração e a tabela de eventos).
- Entidades e chamadas entre componentes: `inception/domain-design/components.md`, com as decisões ADR-001, ADR-005, ADR-008 e ADR-009.
- Requisitos que moldam os contratos: `inception/requirements-analysis/requirements.md` (FR6.8 "não encontrado" para não membros, FR9.2 exclusão de conta, NFR3 isolamento, NFR5 dinheiro exato, NFR7 e NFR13 sem dados pessoais em logs).
- Respostas Q1–Q8 de `contract-design-questions.md`, confirmadas no resumo.

## Como os contratos funcionam neste produto

- **Sem API externa (Q1):** nenhuma API é usada de fora do produto no MVP. O único cliente é o navegador da própria aplicação, servido pelo mesmo deploy, e cada unidade constrói as próprias telas.
- **Portas (Q2, Q8):** cada componente de domínio publica uma porta, uma interface TypeScript com os casos de uso que os outros podem chamar. A chamada acontece no mesmo processo, no servidor, com a sessão da pessoa (ADR-001). Quem chama só enxerga a porta, nunca o domínio nem as tabelas do outro componente.
- **Eventos (Q3, Q4):** um componente publica um fato e os assinantes reagem no mesmo processo, dentro da mesma transação do banco que a ação. Se qualquer reação falha, a transação inteira é desfeita e quem pediu a ação recebe o erro. Nada fica pela metade, e não há fila nem agendador.
- **Erros (Q6):** cada caso de uso devolve um resultado tipado (contrato 7). Erros esperados não viram exceção.
- **Versões (Q5):** cada porta e cada evento tem versão (`V1`). As regras estão em "Regras de dono e de mudança".
- **Dono (Q7):** o componente que oferece a porta ou publica o evento é o dono do contrato. O contrato fica no módulo de contratos desse componente (`<componente>/contracts`), e quem consome depende só desse módulo.

Os nomes das portas, operações e campos estão em inglês porque viram código (`team.md`, Code Style). Valores em dinheiro são sempre centavos inteiros (`amountCents`, NFR5). Meses são `YYYY-MM` no fuso America/Sao_Paulo (FR7.6).

## Contratos

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| 1 | U1 (base), U3 (acréscimos) | U2, U4, U5, U6 | Porta TypeScript no mesmo processo (`OrganizersPortV1`) | Organizers |
| 2 | U1 (base), U2 (acréscimos) | U4, U5 | Porta TypeScript no mesmo processo (`CategoriesPortV1`) | Categories |
| 3 | U1 (base), U2 e U4 (acréscimos) | U2, U5, U6 | Porta TypeScript no mesmo processo (`LedgerPortV1`) | Ledger |
| 4 | U1 (perfil), U4 (cartões) | U3, U4 | Porta TypeScript no mesmo processo (`AccountPortV1`) | Account |
| 5 | U1 (contratos e mecanismo), U3 e U7 (publicações) | U1, U2, U3, U4, U6 | Eventos no mesmo processo e na mesma transação (AsyncAPI) | O componente que publica cada evento |
| 6 | U5 | U3 | Porta TypeScript no mesmo processo (`MonthlyOverviewPortV1`) | MonthlyOverview |
| 7 | U1 | U1–U7 | Esquema compartilhado (`Result` e `DomainError`) | SharedKernel |
| 8 | U1 | U2, U3, U4, U5, U6, U7 | Esquema compartilhado (pontos de extensão da interface) | UiKit |

**Fronteiras externas:**
- **Nenhuma API externa:** não há fronteira com consumidores de fora (Q1).
- **Serviços de terceiros:** o Supabase Auth e o serviço de email de convites são dependências que os componentes usam por adaptadores próprios (`components.md`). Eles não são contratos que o produto oferece.

---

## 1. Porta de Organizers (`OrganizersPortV1`)

**Para que serve:** conferir a participação antes de qualquer leitura ou escrita num organizador, saber a participação autora e listar organizadores e membros.

**Quem oferece cada parte:**
- **U1:** `requireActiveMembership`, `listMyOrganizers`, `getLastUsedOrganizer` e `setLastUsedOrganizer`.
- **U3:** `listActiveMembers` e `getMembershipLabels`.

**Quem consome:**
- **U2:** confere a participação antes de alterar categorias.
- **U4:** confere a participação, obtém a participação autora e atualiza o último organizador usado.
- **U5:** lista os organizadores da pessoa e os nomes das participações para a exportação.
- **U6:** lista os membros ativos.

```typescript
// organizers/contracts/organizers-port.v1.ts — owner: Organizers
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type OrganizerId = string; // UUID
export type MembershipId = string; // UUID

export interface ActiveMembershipV1 {
  organizerId: OrganizerId;
  membershipId: MembershipId; // the caller's own membership
  role: "owner" | "member";
  organizerKind: "personal" | "shared";
}

export interface OrganizerSummaryV1 {
  organizerId: OrganizerId;
  name: string;
  kind: "personal" | "shared";
  activeMemberCount: number;
}

export interface ActiveMemberV1 {
  membershipId: MembershipId;
  displayName: string;
  joinedAt: string; // ISO 8601
}

export interface MembershipLabelV1 {
  membershipId: MembershipId;
  label: string; // displayName, or "ex-membro" when the membership ended
}

export interface OrganizersPortV1 {
  /** NOT_FOUND when the caller is not an active member (FR6.8): never FORBIDDEN, never a hint that the organizer exists. */
  requireActiveMembership(organizerId: OrganizerId): Promise<Result<ActiveMembershipV1>>;
  listMyOrganizers(): Promise<Result<OrganizerSummaryV1[]>>;
  getLastUsedOrganizer(): Promise<Result<OrganizerId>>;
  setLastUsedOrganizer(organizerId: OrganizerId): Promise<Result<void>>;
  /** U3. NOT_FOUND when the caller is not an active member. */
  listActiveMembers(organizerId: OrganizerId): Promise<Result<ActiveMemberV1[]>>;
  /** U3. Labels for authors, including memberships that already ended. */
  getMembershipLabels(organizerId: OrganizerId, membershipIds: MembershipId[]): Promise<Result<MembershipLabelV1[]>>;
}
```

**Falhas:** `NOT_FOUND` para quem não é membro ativo. Uma falha do banco é exceção, registrada sem dados pessoais (contrato 7).

## 2. Porta de Categories (`CategoriesPortV1`)

**Para que serve:** validar a categoria de um lançamento e dar os nomes das categorias, inclusive as arquivadas.

**Quem oferece cada parte:**
- **U1:** `validateForTransaction` e `getCategoryNames`.
- **U2:** `orderForQuickRecord`.

**Quem consome:**
- **U4:** valida a categoria ao registrar e ao editar.
- **U5:** obtém os nomes das categorias para o resumo e para a exportação.
- **A RecordArea, dentro de U2:** usa `orderForQuickRecord`.

```typescript
// categories/contracts/categories-port.v1.ts — owner: Categories
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";

export type CategoryId = string; // UUID
export type TransactionKind = "expense" | "income";

export interface CategoryNameV1 {
  categoryId: CategoryId;
  name: string;
  kind: TransactionKind;
  archived: boolean;
}

export interface CategoryUsageV1 {
  categoryId: CategoryId;
  uses: number;
}

export interface CategoriesPortV1 {
  /** VALIDATION when the category is archived, of another kind, or of another organizer; NOT_FOUND when the caller is not a member. */
  validateForTransaction(organizerId: OrganizerId, categoryId: CategoryId, kind: TransactionKind): Promise<Result<void>>;
  /** Includes archived categories (FR3.3). */
  getCategoryNames(organizerId: OrganizerId, categoryIds: CategoryId[]): Promise<Result<CategoryNameV1[]>>;
  /** U2. The 5 most used first, then the rest in default order (FR3.4). The usage counts come from LedgerPortV1.getCategoryUsage. */
  orderForQuickRecord(organizerId: OrganizerId, kind: TransactionKind, usage: CategoryUsageV1[]): Promise<Result<CategoryNameV1[]>>;
}
```

**Sem ciclo:** Categories não chama Ledger. As contagens de uso chegam como argumento, entregues pela RecordArea (ADR-007).

## 3. Porta de Ledger (`LedgerPortV1`)

**Para que serve:** as leituras de lançamentos de que outros componentes precisam, e "garantir o mês".

**Quem oferece cada parte:**
- **U1:** `listMonthTransactions`.
- **U2:** `getCategoryUsage`.
- **U4:** `ensureMonth`, `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals`, `listTransactionsForExport` e `getSplitExpensesTotal`.
- **U5 (mudança que acrescenta):** `getTransactionMonthRange(organizerIds)`, que devolve o primeiro e o último mês com lançamento (`{ first: MonthRef; last: MonthRef } | null`), e `getMonthTotalsByOrganizer(organizerIds, month)`, que garante o mês de cada organizador e devolve os totais de cada um numa consulta agrupada (`{ organizerId; incomeCents; expenseCents }[]`). As duas devolvem `NOT_FOUND` se a pessoa não for membro ativo de algum dos ids.

**Quem consome:**
- **U2:** as contagens de uso.
- **U5:** "garantir o mês", os totais, os gastos por categoria, os 6 meses e a exportação.
- **U6:** "garantir o mês" e o total de despesas divididas.

```typescript
// ledger/contracts/ledger-port.v1.ts — owner: Ledger
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId, MembershipId } from "@/organizers/contracts/organizers-port.v1";
import type { CategoryId, CategoryUsageV1, TransactionKind } from "@/categories/contracts/categories-port.v1";

export type MonthRef = string; // "YYYY-MM", America/Sao_Paulo

export interface TransactionViewV1 {
  transactionId: string;
  organizerId: OrganizerId;
  kind: TransactionKind;
  amountCents: number; // integer cents, > 0
  categoryId: CategoryId;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  authorMembershipId: MembershipId;
  splitMode: "split" | "individual" | null; // null in personal organizers
  recurring: boolean;
  installment: { number: number; count: number } | null; // "n/N"
}

export interface MonthTotalsV1 {
  incomeCents: number;
  expenseCents: number;
}

export interface LedgerPortV1 {
  /** U4. Idempotent; safe when two members open the same month at once. Materializes recurring occurrences of `month`. */
  ensureMonth(organizerId: OrganizerId, month: MonthRef): Promise<Result<void>>;
  /** U1. Most recent first, 50 per page. Callers run ensureMonth first once U4 exists. */
  listMonthTransactions(organizerId: OrganizerId, month: MonthRef, page: { cursor?: string; limit: 50 }): Promise<Result<{ items: TransactionViewV1[]; nextCursor: string | null }>>;
  /** U4. */
  getMonthTotals(organizerId: OrganizerId, month: MonthRef): Promise<Result<MonthTotalsV1>>;
  /** U4. Expense totals per category, archived categories included. */
  getMonthExpensesByCategory(organizerId: OrganizerId, month: MonthRef): Promise<Result<{ categoryId: CategoryId; totalCents: number }[]>>;
  /** U4. One entry per month in [from, to]. */
  getMonthlyTotals(organizerId: OrganizerId, from: MonthRef, to: MonthRef): Promise<Result<({ month: MonthRef } & MonthTotalsV1)[]>>;
  /** U4. All transactions of the given organizers in [from, to]; never income data (FR9.1). */
  listTransactionsForExport(organizerIds: OrganizerId[], from: MonthRef, to: MonthRef): Promise<Result<TransactionViewV1[]>>;
  /** U4. Sum of expenses marked "split" in the month (FR8.5). */
  getSplitExpensesTotal(organizerId: OrganizerId, month: MonthRef): Promise<Result<{ totalCents: number }>>;
  /** U2. Uses of each category by the caller's membership in the organizer (FR3.4). */
  getCategoryUsage(organizerId: OrganizerId, kind: TransactionKind): Promise<Result<CategoryUsageV1[]>>;
}
```

**Falhas:**
- `NOT_FOUND` para quem não é membro.
- `VALIDATION` para um mês malformado ou um intervalo invertido.
- `ensureMonth` não duplica ocorrências, mesmo chamado duas vezes ao mesmo tempo.

## 4. Porta de Account (`AccountPortV1`)

**Para que serve:** os dados da pessoa de que Organizers precisa, e o dia de fechamento do cartão de que Ledger precisa.

**Quem oferece cada parte:**
- **U1:** `getCurrentPerson`.
- **U4:** `listMyCards` e `getCardClosingDay`. Os cartões são do componente Account, construídos pela U4 (Q9 do Units Generation).

**Quem consome:**
- **U3:** o nome de exibição e o email verificado, para convites e participações.
- **U4 (Ledger):** o dia de fechamento ao registrar ou editar uma compra parcelada.

```typescript
// account/contracts/account-port.v1.ts — owner: Account
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type PersonId = string; // UUID

export interface CurrentPersonV1 {
  personId: PersonId;
  displayName: string;
  verifiedEmail: string; // never logged (NFR13)
}

export interface CardV1 {
  cardId: string;
  name: string;
  closingDay: number; // 1..31
}

export interface AccountPortV1 {
  getCurrentPerson(): Promise<Result<CurrentPersonV1>>;
  /** U4. Only the caller's own cards. */
  listMyCards(): Promise<Result<CardV1[]>>;
  /** U4. NOT_FOUND when the card is not the caller's. */
  getCardClosingDay(cardId: string): Promise<Result<{ closingDay: number }>>;
}
```

**Só a própria pessoa:** a porta nunca devolve dados de outra pessoa. O nome dos outros membros chega por `OrganizersPortV1.getMembershipLabels`.

## 5. Eventos de domínio (AsyncAPI)

**Como os eventos rodam:**
- **Mecanismo e contratos:** o mecanismo de publicação e assinatura e os contratos de todos os eventos nascem na U1.
- **Mesma transação:** cada assinante roda no mesmo processo, dentro da transação da ação que publicou (Q4).
- **Ordem das reações:** a ordem é a da lista `subscribers` de cada canal.
- **Eventos em cadeia:** uma reação pode publicar outro evento, que roda na mesma transação. É o caso de `AccountDeleted`, que leva a `OrganizerDeleted` e a `MembershipEnded`.
- **Sem dado pessoal:** nenhum evento carrega nome, email ou valor. Só carrega identificadores (NFR7).

```yaml
asyncapi: 3.0.0
info:
  title: Organizador Financeiro — eventos de domínio
  version: 1.0.0
  description: >
    Eventos publicados e assinados no mesmo processo, dentro da transação da ação que
    os publica. A falha de qualquer assinante desfaz a transação inteira. Owner de cada
    canal: o componente publicador.
defaultContentType: application/json
channels:
  AccountActivated:
    address: account.activated.v1
    messages:
      AccountActivated:
        $ref: '#/components/messages/AccountActivated'
    x-publisher: Account (U1)
    x-subscribers:
      - Organizers (U1): cria o espaço pessoal "Pessoal", uma única vez (FR1.6)
  OrganizerCreated:
    address: organizers.organizer-created.v1
    messages:
      OrganizerCreated:
        $ref: '#/components/messages/OrganizerCreated'
    x-publisher: Organizers (U1 para o espaço pessoal, U3 para os compartilhados)
    x-subscribers:
      - Categories (U1): cria a lista padrão de despesa e receita (FR3.1)
  AccountDeleted:
    address: account.deleted.v1
    messages:
      AccountDeleted:
        $ref: '#/components/messages/AccountDeleted'
    x-publisher: Account (U7)
    x-subscribers:
      - >
        Organizers (U3): para cada participação da pessoa, nesta ordem:
        (1) se for a única participante ativa (o espaço pessoal ou um compartilhado
        sem outros membros), apaga o organizador e publica OrganizerDeleted;
        (2) senão, se for dona, a posse passa ao membro ativo mais antigo;
        (3) em seguida a participação vira ex-membro e publica MembershipEnded.
      - 'Ledger (U4): apaga os cartões da pessoa'
  MembershipEnded:
    address: organizers.membership-ended.v1
    messages:
      MembershipEnded:
        $ref: '#/components/messages/MembershipEnded'
    x-publisher: Organizers (U3), ao sair, ser removido ou na reação a AccountDeleted
    x-subscribers:
      - 'IncomeSplit (U6): apaga a renda e a preferência de visibilidade da participação'
  OrganizerDeleted:
    address: organizers.organizer-deleted.v1
    messages:
      OrganizerDeleted:
        $ref: '#/components/messages/OrganizerDeleted'
    x-publisher: Organizers (U3), ao apagar um organizador ou na reação a AccountDeleted
    x-subscribers:
      - 'Categories (U2): apaga as categorias do organizador'
      - 'Ledger (U4): apaga lançamentos, séries recorrentes e compras parceladas do organizador'
      - 'IncomeSplit (U6): apaga rendas e preferências do organizador'
operations:
  publishAccountActivated: { action: send, channel: { $ref: '#/channels/AccountActivated' } }
  publishOrganizerCreated: { action: send, channel: { $ref: '#/channels/OrganizerCreated' } }
  publishAccountDeleted: { action: send, channel: { $ref: '#/channels/AccountDeleted' } }
  publishMembershipEnded: { action: send, channel: { $ref: '#/channels/MembershipEnded' } }
  publishOrganizerDeleted: { action: send, channel: { $ref: '#/channels/OrganizerDeleted' } }
components:
  schemas:
    Envelope:
      type: object
      required: [eventId, type, version, occurredAt]
      properties:
        eventId: { type: string, format: uuid }
        type: { type: string }
        version: { type: integer, const: 1 }
        occurredAt: { type: string, format: date-time }
  messages:
    AccountActivated:
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            required: [personId]
            properties:
              personId: { type: string, format: uuid }
    OrganizerCreated:
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            required: [organizerId, kind]
            properties:
              organizerId: { type: string, format: uuid }
              kind: { type: string, enum: [personal, shared] }
    AccountDeleted:
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            required: [personId]
            properties:
              personId: { type: string, format: uuid }
    MembershipEnded:
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            required: [organizerId, membershipId, reason]
            properties:
              organizerId: { type: string, format: uuid }
              membershipId: { type: string, format: uuid }
              reason: { type: string, enum: [left, removed, account-deleted] }
    OrganizerDeleted:
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            required: [organizerId, reason]
            properties:
              organizerId: { type: string, format: uuid }
              reason: { type: string, enum: [deleted-by-owner, account-deleted] }
```

**Ordem completa da exclusão da conta** (o caso de uso da U7, numa única transação):
1. Publica `AccountDeleted`:
   - Organizers apaga os organizadores em que a pessoa era a única participante, publicando `OrganizerDeleted`.
   - Nos demais, Organizers transfere a posse quando a pessoa era dona e transforma a participação em ex-membro, publicando `MembershipEnded`.
   - Ledger apaga os cartões.
2. Account apaga o perfil e os aceites da política.
3. Depois que a transação é gravada, a conta é removida do Supabase Auth (veja "Perguntas em aberto").

**Teste do catálogo:** um teste da U1 confere que cada assinante registrado no código aparece em `x-subscribers` do seu canal, e o inverso. O teste de ponta a ponta da U7 confere que nada sobrou depois da exclusão.

## 6. Porta de MonthlyOverview (`MonthlyOverviewPortV1`)

**Para que serve:** o saldo do mês de cada organizador no seletor (FR6.7).

**Quem oferece e quem consome:** a U5 oferece; o OrganizerSwitcher, construído pela U3, consome por meio do ponto de extensão do contrato 8.

```typescript
// monthly-overview/contracts/monthly-overview-port.v1.ts — owner: MonthlyOverview
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v1";

export interface MonthlyOverviewPortV1 {
  /** Only organizers where the caller is an active member; others are silently left out. */
  getMonthBalances(organizerIds: OrganizerId[], month: MonthRef): Promise<Result<{ organizerId: OrganizerId; balanceCents: number }[]>>;
}
```

**Saldo negativo:** `balanceCents` pode ser negativo, e o sinal é mostrado com "−" e não só pela cor (FR7.1).

## 7. Resultado e erros (`Result` e `DomainError`)

**Para que serve:** a forma única de todo caso de uso responder (Q6). Nasce no SharedKernel da U1.

```typescript
// shared-kernel/contracts/result.v1.ts — owner: SharedKernel
export type DomainErrorCode =
  | "NOT_FOUND"   // also every access by a non-member (FR6.8)
  | "FORBIDDEN"   // a member without the role, e.g. a non-owner removing a member (AC4.6.2)
  | "VALIDATION"  // invalid input, e.g. zero amount, closing day outside 1..31
  | "CONFLICT";   // duplicate category name, idempotency key reused with other data

export interface DomainErrorV1 {
  code: DomainErrorCode;
  /** Stable machine key for the UI text, e.g. "category.duplicate". Never contains personal or financial data. */
  reason: string;
  /** Field-level problems for VALIDATION. */
  fields?: { field: string; reason: string }[];
}

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: DomainErrorV1 };
```

**Regras:**
- **Erros esperados:** um erro esperado nunca é exceção.
- **Falhas inesperadas:** banco fora do ar ou um defeito viram exceção. O servidor registra hora, tipo e um identificador de correlação, sem nome, email, renda nem valores (NFR13), e a tela mostra a mensagem genérica de erro com "Tentar de novo" (FR10.3).
- **Não membro:** recebe sempre `NOT_FOUND`, inclusive quando o organizador existe. `FORBIDDEN` é só para quem é membro mas não tem o papel.
- **Sem tempo limite nem novas tentativas entre componentes:** as chamadas são no mesmo processo. A nova tentativa existe só do navegador para o servidor no registro, e a chave de idempotência evita duplicar (FR2.7, AC2.6.3).

## 8. Pontos de extensão da interface

**Para que serve:** várias unidades acrescentam partes às mesmas telas: o QuickAdd, a TransactionRow, a tela de edição, o Perfil e o seletor. Para que unidades feitas em paralelo não editem o mesmo trecho, a U1 cria esses pontos de extensão, e cada unidade registra o seu item num arquivo próprio.

```typescript
// ui-kit/contracts/extension-points.v1.ts — owner: UiKit
import type { ComponentType } from "react";

/** Perfil (T13): each Unit registers its own items. */
export interface ProfileItemV1 {
  id: string;            // e.g. "cards" (U4), "export" (U5), "delete-account" (U7)
  label: string;         // pt-BR
  order: number;
  href: string;
  destructive?: boolean;
}

/** QuickAdd "Mais opções" and the edit screen (T4, T6): each Unit adds a section. */
export interface TransactionFormSectionV1 {
  id: string;            // "description" (U4), "recurring" (U4), "installments" (U4), "split-mode" (U6)
  order: number;
  visibleWhen: (ctx: { organizerKind: "personal" | "shared"; activeMemberCount: number; mode: "create" | "edit" }) => boolean;
  Component: ComponentType<{ ctx: unknown }>; // section-specific props are typed by the owning Unit
}

/** TransactionRow marks (T5). */
export interface TransactionMarkV1 {
  id: string;            // "recurring", "installment" (U4), "split" (U6)
  render: (tx: { recurring: boolean; installment: { number: number; count: number } | null; splitMode: "split" | "individual" | null }) => string | null;
}

/** Organizer tabs (T5): Lançamentos (U1), Resumo (U5), Divisão (U6), Membros (U3). */
export interface OrganizerTabV1 {
  id: string;
  label: string;
  order: number;
  visibleWhen: (ctx: { organizerKind: "personal" | "shared"; activeMemberCount: number }) => boolean;
}

/** OrganizerSwitcher (U3): optional balance slot filled by U5. */
export interface OrganizerSwitcherBalanceSlotV1 {
  getBalances: (organizerIds: string[]) => Promise<Map<string, number>>; // cents
}
```

**Ordem e textos:** a ordem e os textos dos itens seguem `inception/refined-mockups/mockups.md`. Os registros ficam no código de cada unidade, e o arquivo de contrato só muda quando uma unidade precisa de um tipo de ponto novo.

---

## Regras de dono e de mudança

- **Dono:** o componente provedor é dono da porta e dos eventos que publica (Q7). Só a unidade que está construindo aquele componente muda o contrato, e cada mudança entra por pull request em `develop` com o CI verde (`team.md`).
- **Mudança que acrescenta:** um campo novo opcional, uma operação nova na porta ou um assinante novo num evento não mudam a versão. Quem consome ignora campos que não conhece.
- **Mudança que quebra:** remover ou renomear um campo, mudar um tipo ou mudar o significado de um código de erro cria uma versão nova ao lado da atual (`OrganizersPortV2`, `organizer-deleted.v2`), seguindo Q5.
  - A versão anterior continua no código até nenhum consumidor usá-la, o que o TypeScript estrito mostra pelas referências.
  - Ela é removida num pull request próprio.
  - Como todas as unidades são publicadas juntas, nunca há dois deploys com versões diferentes ao mesmo tempo.
- **Eventos:** um evento novo ou um assinante novo atualiza o bloco AsyncAPI acima e o teste do catálogo no mesmo pull request.
- **Fora dos contratos:** nenhum componente lê ou escreve tabelas de outro.
  - As políticas de Row Level Security consultam a tabela de participações de Organizers, e é a única dependência de tabela entre componentes, só no banco (R-04 da revisão do Domain Design).
  - O acesso restrito às rendas fica dentro do adaptador de IncomeSplit e não aparece em nenhuma porta (ADR-005).

## Perguntas em aberto

| Contract | Question | Blocks |
|---|---|---|
| Todos (transação com a sessão da pessoa) | O cliente HTTP do Supabase não abre uma transação com várias operações. As reações na mesma transação (Q4) e o Row Level Security com a sessão da pessoa (ADR-001) pedem outra forma de falar com o banco, por exemplo uma conexão direta ao Postgres com as credenciais da pessoa aplicadas na transação, ou funções no banco. Qual forma usar? Decidir no NFR Design. | U1 |
| 5. `AccountDeleted` | A remoção no Supabase Auth acontece fora da transação do banco. Se ela falhar depois da gravação, como a conta fica marcada e quem tenta de novo? | U7 |
| 5. `AccountDeleted` | Transferir a posse e transformar participações em ex-membro mexe em linhas de outros membros. As políticas de Row Level Security precisam permitir isso na reação, sem abrir acesso fora dela. | U3 |
| 5. `OrganizerDeleted` | Apagar um organizador com muitos lançamentos numa transação só precisa caber no tempo máximo de execução do plano gratuito da Vercel, que precisa ser conferido. | U3, U4 |
| 3. `ensureMonth` | Qual intervalo de meses a exportação garante antes de ler (R-01 da revisão do Domain Design)? Decidir no Functional Design da U4. | U4, U5 |
| 5. `MembershipEnded` | Ao apagar a renda de quem saiu, a divisão de meses passados dos membros que ficam não pode ser recalculada (R-03 da revisão do Domain Design). Se a divisão de meses encerrados for guardada, o contrato de IncomeSplit ganha uma entidade nova. | U6 |
| 4. `getCardClosingDay` | Se um cartão em uso puder ser apagado, a edição de uma compra parcelada precisa do dia de fechamento guardado na própria compra (R-05 da revisão do Domain Design). | U4 |
