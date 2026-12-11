# Contratos — Dinheiro no nível da pessoa

**Entradas:**
- **Unidades:** `inception/units-generation/unit-of-work.md` (unit-of-work). São U1 a U7, todas `service`, publicadas juntas na mesma aplicação.
- **Dependências:** `inception/units-generation/unit-of-work-dependency.md` (unit-of-work-dependency). Traz o grafo, os pontos de integração e a ordem de `AccountDeleted`.
- **Componentes e entidades:** `inception/domain-design/components.md` (components), com as decisões ADR-012 a ADR-018.
- **Requisitos que moldam os contratos:** `inception/requirements-analysis/requirements.md` (requirements):
  - FR5.4: renda escondida nunca sai do banco;
  - FR6: "de quem é" e confirmação;
  - FR12.2: Pessoal do outro só somado na fatura;
  - FR17: dados só da própria pessoa e exclusão de conta;
  - NFR2: isolamento;
  - NFR3: dinheiro exato;
  - NFR7: sem dados pessoais em logs.
- **Contratos que já existem:** `src/*/contracts/*.v1.ts`, `src/platform/events/catalog.asyncapi.yaml` e as regras de mudança da primeira entrega.
- **Respostas:** Q1 a Q3 de `contract-design-questions.md`, confirmadas no resumo.

## Como os contratos funcionam nesta mudança

- **Sem API externa.** O único cliente é o navegador da própria aplicação, por Server Actions, no mesmo deploy.
- **Portas.** Cada componente oferece uma interface TypeScript com os casos de uso que os outros podem chamar, no mesmo processo e com a sessão da pessoa. Quem chama enxerga só a porta.
- **Eventos.** São publicados e assinados no mesmo processo, dentro da transação da ação. A falha de qualquer assinante desfaz tudo. Não há fila, nova tentativa nem tempo limite entre componentes.
- **Funções restritas (Q2).** As leituras e escritas que cruzam donos ficam em funções do banco: SECURITY DEFINER, `search_path` vazio, chamáveis só por `authenticated`. Cada uma confere o chamador por conta própria. A assinatura delas é contrato, como as portas.
- **Erros.** Cada caso de uso devolve `Result`:
  - `NOT_FOUND` para quem não é membro ou não é dono (nunca `FORBIDDEN` para não revelar que o item existe);
  - `VALIDATION` para entrada inválida;
  - `CONFLICT` para corrida ou estado que mudou.

  As funções restritas sinalizam com `errcode` (`42501` sem permissão, `22023` entrada inválida, `40001` conflito), e o adaptador traduz para `Result`.
- **Versões (Q1).** Um contrato que quebra ganha uma V2 ao lado da V1 (veja "Regras de dono e de mudança").
- **Formato dos valores.**
  - Dinheiro: centavos inteiros (`…Cents`, inteiro seguro do JavaScript).
  - Meses: `YYYY-MM` no fuso America/Sao_Paulo.
  - Datas: `YYYY-MM-DD`.
  - Nomes: em inglês, porque viram código.

## Contratos

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| 1 | U1 (base), U2 (acréscimos) | U4 (PersonalBalance), WebApp de U1, U2 e U4 | Porta TypeScript no mesmo processo (`PersonalIncomePortV1`) | PersonalIncome |
| 2 | U1 (base), U3, U5 e U7 (acréscimos) | U2, U4, U5, U7; Organizers, Categories, IncomeSplit e MonthlyOverview | Porta TypeScript no mesmo processo (`LedgerPortV2`, substitui `LedgerPortV1`) | Ledger |
| 3 | U4 | U4 (PersonalBalance), WebApp de U4 (Pendências) | Porta TypeScript no mesmo processo (`IncomeSplitPortV1`, nova) | IncomeSplit |
| 4 | U4 | WebApp de U4 (topo do organizador, seletor) | Porta TypeScript no mesmo processo (`MonthlyOverviewPortV2`, substitui a V1) | MonthlyOverview |
| 5 | U4 (base), U5, U6 e U7 (acréscimos) | WebApp de U4 a U7 | Porta TypeScript no mesmo processo (`PersonalBalancePortV1`) | PersonalBalance |
| 6 | U5 | U5 (Ledger), WebApp de U5 | Porta TypeScript no mesmo processo (`CardsPortV1`) | Cards |
| 7 | U5 | WebApp de U5 | Porta TypeScript no mesmo processo (`AccountPortV2`, sem cartões) | Account |
| 8 | U6 | U6 (PersonalBalance), WebApp de U6 | Porta TypeScript no mesmo processo (`SavingsPortV1`) | Savings |
| 9 | U7 | WebApp de U7 | Porta TypeScript no mesmo processo (`BenefitsPortV1`) | Benefits |
| 10 | U1 a U7 (assinantes); U5 (campo novo) | Organizers, Cards, PersonalIncome, PersonalBalance, Savings, Benefits, IncomeSplit | Eventos no mesmo processo e na mesma transação (AsyncAPI) | Componente publicador (Account, Organizers) |
| 11 | U1 (renda do perfil), U2 (ajustes), U3 (só `split`) | U1 e U3 (IncomeSplit), U4 (porta pública) | Esquema compartilhado: `app.month_split`, `app.freeze_split_on_exit` | IncomeSplit |
| 12 | U3 (base), U5 e U7 (campos copiados) | U3, U4, U5, U7 (Ledger) | Esquema compartilhado: `ownership`, `app.answer_expense_confirmation`, `app.ensure_series_month`, `app.write_installments` | Ledger |
| 13 | U5 | U5 (Cards) | Esquema compartilhado: `app.card_invoice` | Cards |
| 14 | U7 | U7 (Ledger, Benefits) | Esquema compartilhado: gatilho `app.check_paid_with_benefit` | Ledger (gatilho), Benefits (tabela lida) |
| 15 | U1, U2, U4, U5, U6, U7 | Account (exclusão de conta) | Esquema compartilhado: funções `app.delete_my_*_on_account_deletion` | O componente dono de cada tabela |
| 16 | U1 | U1 (IncomeSplit, no congelamento) | Esquema compartilhado: `app.end_membership` guarda, só durante a transação, a pessoa do vínculo encerrado | Organizers |

---

## 1. Porta de PersonalIncome (`PersonalIncomePortV1`)

**Para que serve:** as fontes, os ajustes e as entradas avulsas da própria pessoa. A porta nunca devolve a renda de outra pessoa (ADR-016).

**Quem oferece cada parte:**
- **U1:** fontes, histórico do valor padrão, encerramento e `getMonthIncome` só com as fontes.
- **U2:** ajustes, entradas avulsas e `getMonthIncome` completo.

**Quem consome:**
- **U4:** o PersonalBalance, para as entradas do mês.
- **O WebApp:** o Perfil (R3, R4 e R5).

```typescript
// personal-income/contracts/personal-income-port.v1.ts — owner: PersonalIncome
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export type IncomeSourceId = string; // UUID

export interface IncomeSourceV1 {
  sourceId: IncomeSourceId;
  name: string; // 1..60 chars
  startMonth: MonthRef;
  endMonth: MonthRef | null; // last month it counts; null = open
  currentDefaultCents: number; // integer cents, 1..999_999_999
}

export interface MonthIncomeLineV1 {
  sourceId: IncomeSourceId;
  name: string;
  defaultCents: number; // value in force for the month
  adjustedCents: number | null; // U2; null = no adjustment; 0 is a valid adjustment
  effectiveCents: number; // adjustedCents ?? defaultCents
}

export interface OneOffIncomeV1 {
  oneOffId: string;
  receivedOn: string; // "YYYY-MM-DD"
  amountCents: number; // integer cents, > 0
  description: string; // 1..140 chars
}

export interface MonthIncomeV1 {
  month: MonthRef;
  sources: MonthIncomeLineV1[];
  oneOffs: OneOffIncomeV1[]; // U2; [] in U1
  splitIncomeCents: number; // sum of effectiveCents: what counts in the Divisão (FR5.1)
  totalIncomeCents: number; // splitIncomeCents + one-offs: what counts in the balance (FR1.6)
}

export interface PersonalIncomePortV1 {
  /** U1. Only the caller's sources, open and ended. */
  listMySources(): Promise<Result<IncomeSourceV1[]>>;
  /** U1. VALIDATION when the amount is out of range or the start month is invalid. */
  createSource(input: { name: string; defaultCents: number; startMonth: MonthRef }): Promise<Result<IncomeSourceV1>>;
  /** U1. The new default applies from the current month on; earlier months keep their history (FR1.4). */
  changeSourceDefault(sourceId: IncomeSourceId, defaultCents: number): Promise<Result<IncomeSourceV1>>;
  /** U1. Counts until the month before `fromMonth` (FR1.5). */
  endSource(sourceId: IncomeSourceId, fromMonth: MonthRef): Promise<Result<void>>;
  /** U1 (sources only), U2 (adjustments and one-offs). Only the caller's income. */
  getMonthIncome(month: MonthRef): Promise<Result<MonthIncomeV1>>;
  /** U1. One entry per month in [from, to], for the balance (U4). */
  getMonthlyIncomeTotals(from: MonthRef, to: MonthRef): Promise<Result<{ month: MonthRef; totalIncomeCents: number }[]>>;
  /**
   * U2. The lines changed in R4, in one transaction with the person's lock taken once: each line
   * adjusts the month (amountCents 0..999_999_999) or goes back to the default (amountCents null,
   * or equal to the default in force). All or nothing; the first failure names its line (BR1.8).
   * A month frozen in a split is accepted: the frozen split does not change (FR5.6, BR1.6).
   */
  saveMonthIncome(month: MonthRef, lines: { sourceId: IncomeSourceId; amountCents: number | null }[]): Promise<Result<void>>;
  /** U2. One line of saveMonthIncome; a frozen month is accepted and its split does not change (FR5.6). */
  adjustMonth(sourceId: IncomeSourceId, month: MonthRef, amountCents: number): Promise<Result<void>>;
  /** U2. Back to the default (FR1.3); any well-formed month; without an adjustment it is a success. */
  clearAdjustment(sourceId: IncomeSourceId, month: MonthRef): Promise<Result<void>>;
  /** U2. */
  addOneOff(input: { receivedOn: string; amountCents: number; description: string; idempotencyKey: string }): Promise<Result<OneOffIncomeV1>>;
  /** U2. */
  removeOneOff(oneOffId: string): Promise<Result<void>>;
}
```

**Falhas:**
- `NOT_FOUND` para uma fonte ou entrada que não é da pessoa.
- `VALIDATION` para valor fora de 1 a 999.999.999 centavos (de 0 a 999.999.999 num ajuste), nome vazio ou mês inválido. Em `saveMonthIncome`, a falha diz a linha a que se refere.
- O ajuste de um mês congelado é aceito: a Divisão congelada não muda (U2, Q1 do desenho funcional; BR1.6).

**Campos de U2:** `MonthIncomeLineV1.adjustedCents` e `effectiveCents`, e `MonthIncomeV1.oneOffs`, `splitIncomeCents` e `totalIncomeCents`, como no bloco acima. `getMonthlyIncomeTotals` passa a somar as entradas avulsas de cada mês.

## 2. Porta de Ledger (`LedgerPortV2`)

**Para que serve:** as leituras de gastos de que os outros precisam. A V2 nasce em U1, sem entradas, e substitui a `LedgerPortV1` (Q1).

**Quem oferece cada parte:**
- **U1:** a V2 com as operações da V1 sem entradas:
  - `kind` sai;
  - `MonthTotalsV2` só tem gastos;
  - `getCategoryUsage` sem `kind`.
- **U3:** `ownership`, `confirmation`, `listMyPendingConfirmations`, `listMyRefusedExpenses` e `getMyShareInputs`.
- **U4:** `listMyMonthExpenses(month)` (BR5.4); `getMyShareInputs` passa a incluir os meses dos organizadores deixados até o mês da saída, sem categoria, com `ShareInputV2.leftOrganizer` e `categoryId` nulo nessas linhas; as somas saem de `app.my_share_inputs`, e `ensureMonth` não roda para organizadores deixados (BR3.3; NFR2.23, NFR2.24).
- **U5:** `card` e `invoiceMonth` em cada gasto, também nas compras à vista (não só nas parcelas); `ShareInputV2.month` é o mês da fatura nas compras com cartão; os leitores de mês (totais, categorias, lista do mês, `listMyMonthExpenses`, `getMyShareInputs` e o total Dividido) usam a coluna `counting_month` (Q1 do desenho não funcional de U5), e a ordem dentro do mês continua pela data. O registro rápido valida o cartão por `CardsPortV1.canUseCard` e `getClosingDay`, no lugar de `AccountPortV1.getCardClosingDay`.
- **U7:** `paidWithBenefitId` e `getBenefitUsage`.

**Quem consome:**
- **Organizers:** `countOrganizerTransactions`.
- **Categories:** `getCategoryUsage`.
- **IncomeSplit:** `ensureMonth`, `getSplitExpensesTotal`.
- **MonthlyOverview:** totais, por categoria e exportação.
- **U4 (PersonalBalance):** `getMyShareInputs`, pendências e recusados.
- **U7 (Benefits):** `getBenefitUsage`.

```typescript
// ledger/contracts/ledger-port.v2.ts — owner: Ledger
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId, MembershipId } from "@/organizers/contracts/organizers-port.v1";
import type { CategoryId, CategoryUsageV1 } from "@/categories/contracts/categories-port.v1";

export type MonthRef = string; // "YYYY-MM", America/Sao_Paulo

/** U3. One value domain: TS type, DB check, zod schema and UI options (ADR-014). */
export type OwnershipV2 =
  | { kind: "split" } // Dividida
  | { kind: "author" } // Só minha (of the author)
  | {
      kind: "member";
      ownerMembershipId: MembershipId;
      confirmation: "pending" | "confirmed" | "refused";
      confirmationRevision: number; // U3 (NFR3.16): sent back with the answer; a stale one is CONFLICT
      ownerEnded: boolean; // U3 (BR6.3): the named membership has ended, for the exit mark
    };

export interface ExpenseViewV2 {
  transactionId: string;
  organizerId: OrganizerId;
  amountCents: number; // integer cents, > 0; always an expense
  categoryId: CategoryId;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  authorMembershipId: MembershipId;
  ownership: OwnershipV2 | null; // U3; null in personal organizers
  recurring: boolean;
  installment: { number: number; count: number } | null;
  card: { cardId: string; invoiceMonth: MonthRef } | null; // U5
  paidWithBenefitId: string | null; // U7; only with ownership author or a personal organizer
}

export interface MonthTotalsV2 {
  expenseCents: number; // pending and refused expenses excluded (FR4.3, FR9; U3 BR7.2, also in the per-category totals)
}

/** U3. What the PersonalBalance needs to compute "minha parte"; never other people's data. */
export interface ShareInputV2 {
  organizerId: OrganizerId;
  organizerKind: "personal" | "shared";
  month: MonthRef; // the month the expense counts in: invoiceMonth for card purchases (U5), else occurredOn
  categoryId: CategoryId | null; // U4: null only on the rows of an organizer the caller left (BR3.3)
  amountCents: number;
  rule: "full" | "split" | "zero"; // full: personal, author is me, or member=me confirmed; split: Dividida; zero: pending, refused, someone else's, or paid with a benefit (U7)
  leftOrganizer: boolean; // U4: true for the months of an organizer the caller left, up to the exit month (BR3.3)
}

export interface LedgerPortV2 {
  ensureMonth(organizerId: OrganizerId, month: MonthRef): Promise<Result<void>>;
  listMonthExpenses(organizerId: OrganizerId, month: MonthRef, page: { cursor?: string; limit: 50 }): Promise<Result<{ items: ExpenseViewV2[]; nextCursor: string | null }>>;
  getMonthTotals(organizerId: OrganizerId, month: MonthRef): Promise<Result<MonthTotalsV2>>;
  getMonthExpensesByCategory(organizerId: OrganizerId, month: MonthRef): Promise<Result<{ categoryId: CategoryId; totalCents: number }[]>>;
  getMonthlyTotals(organizerId: OrganizerId, from: MonthRef, to: MonthRef): Promise<Result<({ month: MonthRef } & MonthTotalsV2)[]>>;
  listExpensesForExport(organizerIds: OrganizerId[], from: MonthRef, to: MonthRef): Promise<Result<ExpenseViewV2[]>>;
  /** Sum of "split" expenses only (U3 narrows it; U1 keeps today's rule). */
  getSplitExpensesTotal(organizerId: OrganizerId, month: MonthRef): Promise<Result<{ totalCents: number }>>;
  getCategoryUsage(organizerId: OrganizerId): Promise<Result<CategoryUsageV1[]>>;
  countOrganizerTransactions(organizerId: OrganizerId): Promise<Result<{ count: number }>>;
  getTransactionMonthRange(organizerIds: OrganizerId[]): Promise<Result<{ first: MonthRef; last: MonthRef } | null>>;
  getMonthTotalsByOrganizer(organizerIds: OrganizerId[], month: MonthRef): Promise<Result<({ organizerId: OrganizerId } & MonthTotalsV2)[]>>;
  /** U3. Ensures each month of each of the caller's active organizers, then returns the caller's share inputs in [from, to]. U4: sums come from app.my_share_inputs and include the organizers the caller left, up to the exit month, without category. */
  getMyShareInputs(from: MonthRef, to: MonthRef): Promise<Result<ShareInputV2[]>>;
  /** U4 (BR5.4). Expenses of the month in every organizer where the caller is an active member, most recent first. */
  listMyMonthExpenses(month: MonthRef): Promise<Result<ExpenseViewV2[]>>;
  /** U3. Expenses named for the caller and still pending (FR6.6); at most 100, most recent first (NFR1.22, U3 performance design). */
  listMyPendingConfirmations(): Promise<Result<ExpenseViewV2[]>>;
  /** U3. Expenses the caller launched that the named member refused (FR6.5); at most 100 (NFR1.22). */
  listMyRefusedExpenses(): Promise<Result<ExpenseViewV2[]>>;
  /** U7. Expenses paid with the caller's benefit, by month, organizer and category (FR15.3). */
  getBenefitUsage(benefitId: string, month: MonthRef): Promise<Result<{ organizerId: OrganizerId; categoryId: CategoryId; totalCents: number; count: number }[]>>;
}
```

**Falhas:**
- `NOT_FOUND` para quem não é membro ou para um benefício que não é da pessoa.
- `VALIDATION` para mês malformado ou intervalo invertido.
- `ensureMonth` continua idempotente.
- `getMyShareInputs` nunca devolve descrição de gasto de outro membro. Ela devolve só o que entra na conta da pessoa.
- `getMyShareInputs` devolve uma linha por organizador, mês, categoria e regra, com a soma dos gastos em centavos inteiros (U3, NFR1.23: uma linha por gasto passava de 400 ms com o volume de Q1).

## 3. Porta de IncomeSplit (`IncomeSplitPortV1`, nova)

**Para que serve:** dar ao PersonalBalance e às Pendências a cota da pessoa, sem valor de renda (ADR-016). Oferecida por U4.

```typescript
// income-split/contracts/income-split-port.v1.ts — owner: IncomeSplit
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

/** Status order (BR3.2): frozen, then no-split (fewer than 2 active members), then waiting, then complete. */
export type MySplitShareV1 =
  | { organizerId: OrganizerId; month: MonthRef; left: boolean; status: "complete" | "frozen"; proportionBasisPoints: number; shareCents: number; hasSplitExpenses: boolean } // 6000 = 60.00 %
  | { organizerId: OrganizerId; month: MonthRef; left: false; status: "waiting"; hasSplitExpenses: boolean; missingMembers: { label: string; reason: "no-income" | "no-consent"; isCaller: boolean }[] }
  | { organizerId: OrganizerId; month: MonthRef; left: false; status: "no-split"; hasSplitExpenses: boolean } // fewer than 2 active members
  | { organizerId: OrganizerId; month: MonthRef; left: true; status: "left-unsettled" }; // U4 (BR3.3): an organizer the caller left, month not frozen

export interface IncomeSplitPortV1 {
  /** One entry per (shared organizer of the caller, month) in [from, to], plus the months of the organizers she left up to the exit month (left: true). Never an income value. Reads app.my_month_splits and app.my_left_month_splits. */
  getMyShares(from: MonthRef, to: MonthRef): Promise<Result<MySplitShareV1[]>>;
  /** Waiting splits of the caller's active organizers in [from, to], for Pendências (FR8.6, BR6.3). */
  listWaitingSplits(from: MonthRef, to: MonthRef): Promise<Result<Extract<MySplitShareV1, { status: "waiting" }>[]>>;
}
```

**Falhas:**
- Organizadores em que a pessoa não é membro ativo ficam fora, sem erro; os deixados entram só até o mês da saída, com `left: true`.
- `VALIDATION` para mês malformado ou intervalo invertido.
- Nenhum campo de renda (NFR2.25); um teste de tipo confere isso.

## 4. Porta de MonthlyOverview (`MonthlyOverviewPortV2`)

**Para que serve:** o topo e o seletor do organizador, agora só com saídas. Oferecida por U4. Substitui a V1, que dava "entradas menos gastos".

```typescript
// monthly-overview/contracts/monthly-overview-port.v2.ts — owner: MonthlyOverview
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export interface MonthlyOverviewPortV2 {
  /** Total expenses of each organizer in the month, pending and refused excluded (FR9.2). Non-member ids are left out. */
  getMonthExpenseTotals(organizerIds: OrganizerId[], month: MonthRef): Promise<Result<{ organizerId: OrganizerId; expenseCents: number; outsideTotalCents: number }[]>>; // U4 (BR7.4): outsideTotalCents = pending + refused
}
```

A "minha parte" do topo vem do `PersonalBalancePortV1.getMyOrganizerShare`, nunca do MonthlyOverview (ADR-012). A exportação CSV continua sem renda, patrimônio, saldo, caixinhas e benefícios (FR17.2).

## 5. Porta de PersonalBalance (`PersonalBalancePortV1`)

**Para que serve:** o patrimônio, o saldo e as leituras do painel, sempre só da própria pessoa.

**Quem oferece cada parte:**
- **U4:** a porta inteira, com `investedCents` e `redeemedCents` em zero.
- **U5:** a regra do mês da fatura, que entra pelo `ShareInputV2.month`.
- **U6:** `investedCents`, `redeemedCents` e as caixinhas no patrimônio total.
- **U7:** a regra do benefício, que entra pelo `rule: "zero"`.

A forma da porta não muda depois de U4.

```typescript
// personal-balance/contracts/personal-balance-port.v1.ts — owner: PersonalBalance
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { CategoryId } from "@/categories/contracts/categories-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export interface StartingWealthV1 {
  amountCents: number; // >= 0 (FR2.1)
  startMonth: MonthRef; // month first informed: the balance starts here
}

export interface MonthBalanceV1 {
  month: MonthRef;
  openingCents: number; // may be negative
  incomeCents: number;
  myExpensesCents: number;
  investedCents: number; // U6
  redeemedCents: number; // U6
  closingCents: number; // opening + income - myExpenses - invested + redeemed (FR7.1)
  /** [] = complete. U4 (BR4.3): each item names the month it comes from; earlier-month-partial carries the origin month. */
  partial: { organizerId: OrganizerId; month: MonthRef; reason: "split-waiting" | "left-unsettled" | "earlier-month-partial" }[];
}

export type ExpenseMarkV1 =
  | "personal" | "split" | "mine" | "someone-else" | "pending-mine" | "pending-other"
  | "refused-mine" | "refused-other" | "split-waiting" | "left-organizer";

/** U4 (BR5.4). One expense of the month, or the summary row of an organizer the caller left. */
export interface MonthExpenseLineV1 {
  transactionId: string | null; // null only on the left-organizer summary row
  organizerId: OrganizerId;
  categoryId: CategoryId | null; // null only on the summary row
  occurredOn: string | null; // "YYYY-MM-DD"; null only on the summary row
  description: string | null;
  amountCents: number | null; // whole expense; null on the summary row
  myValueCents: number; // what counts for the caller (BR3.6 distribution over the whole month)
  mark: ExpenseMarkV1;
  ownerMembershipId: string | null; // the named member on "member" expenses, for the mark label
  authorMembershipId: string | null;
}

export interface PersonalBalancePortV1 {
  getStartingWealth(): Promise<Result<StartingWealthV1 | null>>;
  /** VALIDATION when negative or above 9 999 999 999. Changing it recalculates every month from startMonth (FR2.3). */
  setStartingWealth(amountCents: number): Promise<Result<StartingWealthV1 & { created: boolean }>>;
  /** NOT_FOUND when no starting wealth was informed yet (welcome not done). VALIDATION month.beforeStart before startMonth; VALIDATION month.invalid for a malformed or future month (BR1.3). */
  getMonthBalance(month: MonthRef): Promise<Result<MonthBalanceV1>>;
  /** Panel blocks (FR8.3, FR8.4). The organizer amounts add up exactly to myExpensesCents. U4 (BR3.7, BR5.3): categoryId null on the "Divisão congelada" row and on the row of an organizer the caller left. */
  getMyMonthBreakdown(month: MonthRef): Promise<Result<{
    byOrganizer: { organizerId: OrganizerId; myShareCents: number; left: boolean }[];
    byCategory: { categoryId: CategoryId | null; organizerId: OrganizerId; myShareCents: number }[];
  }>>;
  /** U4 (BR5.4). The month list with what counts for the caller; the lines add up to myExpensesCents. */
  getMyMonthExpenses(month: MonthRef): Promise<Result<MonthExpenseLineV1[]>>;
  /** Organizer header (FR9.1). NOT_FOUND when not an active member. */
  getMyOrganizerShare(organizerId: OrganizerId, month: MonthRef): Promise<Result<{ myShareCents: number; partial: boolean }>>;
  /** U6. Balance + savings boxes (FR14.5); equals the closing balance of the month until U6. */
  getTotalWealth(month: MonthRef): Promise<Result<{ totalCents: number }>>;
}
```

**Falhas (U4):** `NOT_FOUND` sem patrimônio; `VALIDATION` com `month.beforeStart` antes do início e `month.invalid` em mês malformado ou futuro; uma soma fora do inteiro seguro ou uma conferência que não fecha vira erro inesperado (`balance.overflow`, `balance.sum_mismatch`), nunca um número arredondado.

**Resumo guardado por mês (U4, ADR-012, decisão do portão de B4):** a forma da porta não muda. Por trás dela, o PersonalBalance guarda os meses passados já calculados de cada pessoa e os apaga a partir do mês mudado, no mesmo comando da mudança (NFR9.1). O cálculo lê o resumo logo depois do patrimônio, faz as três leituras só a partir do primeiro mês sem resumo (o mês pedido é sempre calculado), abre com o saldo final do último mês guardado e herda o parcial dos meses guardados; o resultado é o mesmo do cálculo desde o início. O mês atual nunca é guardado. Uma falha ao gravar o resumo é registrada (`balance.summary_save_failed`) e não muda a resposta. As Pendências procuram a Divisão em espera só a partir do mês guardado mais antigo em espera, ou do primeiro mês sem resumo.

**Marcas só acrescentadas (U4, Step 22 do plano de código, decisão sua no `verify`; NFR3.5, NFR1.7, NFR1.16):** a marca de invalidação deixou de ser uma linha por pessoa atualizada a cada mudança (`app.balance_dirty`, apagada) e passou a ser `app.balance_dirty_log`, em que cada invalidação só acrescenta uma linha; duas mudanças ao mesmo tempo nunca esperam uma pela outra. A invalidação também não apaga mais os meses guardados: a leitura ignora os meses a partir da menor marca da pessoa, e a gravação os sobrescreve. A `version` da leitura passou a ser o instantâneo do banco nessa leitura (texto), e a gravação consome só as marcas visíveis nele. O congelamento da Divisão não invalida (ver o contrato 11).

```yaml
# shared-schema — owner: PersonalBalance (U4, ADR-012), additive
tables:
  app.balance_month_summary: (person_id, month) primary key; income_cents, my_expenses_cents, closing_cents bigint; computed_at
  app.balance_month_organizer: (person_id, month, organizer_id) primary key; my_share_cents bigint; split_status in (frozen, no-split, waiting, complete, left-unsettled, none); left boolean; (person_id, month) -> balance_month_summary on delete cascade; organizer_id -> organizer on delete cascade
  app.balance_dirty_log: id bigint identity primary key; person_id -> user_profile (no cascade); from_month date null (first month to compute again; null: from the person's start); xact_id xid8 default pg_current_xact_id() (the transaction of the change); index (person_id, xact_id)   # Step 22, in place of app.balance_dirty (dropped)
security: RLS enabled and forced; select only of the caller's own rows; no client role writes (nor uses the identity sequence)
marks: only appended by the invalidation, never updated; deleted only by the caller's own save (the marks its read saw) and by the deletion of contract 15
split_status: waiting and left-unsettled are stored only when they leave the month partial (BR4.3); otherwise the situation that decided the quota (frozen, no-split, complete) or none
---
function: app.my_balance_summary(p_to text) returns jsonb   # U4 (ADR-012)
security: security definer, search_path '', stable, plpgsql
callers: authenticated (else no execute); without auth.uid() -> 42501; malformed month -> 22023
returns: { fromMonth, version (text: the pg_snapshot of the read, "xmin:xmax:xip"), months: [{ month, incomeCents, myExpensesCents, closingCents, organizers: [{ organizerId, myShareCents, splitStatus, left }] }] }, only the caller's months before p_to and before her smallest mark (none when a mark is null), oldest first; fromMonth is the smallest mark (her start when a mark is null; null without marks); every amount as text
---
function: app.save_my_balance_summary(p_version text, p_months jsonb) returns boolean   # U4 (ADR-012); Step 22: in place of the version with p_version bigint (dropped)
security: security definer, search_path ''
callers: authenticated (else no execute); without auth.uid() -> 42501; a version that is not a snapshot, or malformed months -> 22023
behaviour: one save per person at a time (transaction advisory lock); writes nothing and returns false when a mark of the caller that the read did not see (committed after the read, not visible in p_version, or left by this same transaction) reaches a month written: null, or not after the last month written (20261208220000: a later mark says nothing about the months before it, and stays, not consumed); never writes the current month nor a later one (São Paulo), a month before the start, or anything without a starting wealth; amounts arrive as text; deletes only the caller's marks visible in p_version and not left by this same transaction and, when the months written stop before the month before the current one, appends a mark at the month after the last one written; a mark of a transaction still open is never deleted
---
function: private.invalidate_balance(p_person_ids uuid[], p_from_month date) returns void   # U4 (ADR-012; NFR9.1); Step 22: only appends
callers: only the invalidation triggers and app.withdraw_income_consent (no client role executes it)
behaviour: appends one mark per person from the month (null: from each person's start), and none when this same transaction already left one for her covering the month; updates and deletes nothing; skips a change only of future months and, during an account deletion, the person being deleted
triggers (statement level, same command as the change): app.transaction (old and new month; everyone with a window there), app.card (closing day), app.income_source, app.income_source_amount, app.income_source_adjustment, app.income_one_off (the person and her partners in shared organizers, from the month), app.income_sharing_settings, app.membership, app.membership_exit (the organizer's members and who left, from the start: app.month_split counts today's members for every month not frozen), app.split_snapshot, app.split_snapshot_share (from the frozen month), app.organizer (before delete), app.starting_wealth (the person, from the start)
freeze (Step 22; NFR1.7, NFR1.16): the triggers of app.split_snapshot, app.split_snapshot_share and app.income_sharing_settings skip the invalidation while the transaction-local mark app.balance_freezing is on; app.freeze_split_on_exit turns it on only when the organizer was already invalidated from the start in the same transaction (see contract 11)
```

## 6. Porta de Cards (`CardsPortV1`)

**Para que serve:** os cartões, o compartilhamento, o pagamento e o repasse, e o que o Ledger precisa ao registrar uma compra. Oferecida por U5 (ADR-013).

```typescript
// cards/contracts/cards-port.v1.ts — owner: Cards (U5; o arquivo em src/ é a fonte da verdade)
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export type CardId = string; // UUID
export type InvoiceStatusV1 = "open" | "partially-paid" | "paid"; // shown as text (NFR6)
export type CardShareStatusV1 = "invited" | "active" | "ended"; // refused and cancelled never appear

export interface CardV1 {
  cardId: CardId;
  name: string; // 1..40
  closingDay: number; // 1..31
  role: "owner" | "guest";
  share: { status: CardShareStatusV1; otherPersonLabel: string } | null;
  archived: boolean;
  currentInvoice: { invoiceMonth: MonthRef; totalCents: number; status: InvoiceStatusV1 }; // NFR1.48, NFR2.38
}

export interface CardInviteV1 { cardId: CardId; cardName: string; ownerLabel: string } // NFR2.29
export interface EligibleGuestV1 { personId: string; displayName: string; organizerName: string } // R11, NFR2.36

export interface InvoiceItemV1 { // BR4.6
  transactionId: string; occurredOn: string; description: string | null; categoryId: string;
  amountCents: number; installment: { number: number; count: number } | null;
  organizerId: string; organizerName: string; organizerKind: "personal" | "shared";
  ownership: "split" | "author" | "member" | null; ownerDisplayName: string | null; // only in member
  confirmationStatus: "pending" | "confirmed" | "refused" | null;
}
export interface InvoicePaymentV1 { paymentId: string; paidOn: string; amountCents: number; mine: boolean }
export interface InvoiceTransferV1 { transferId: string; transferredOn: string; amountCents: number; recordedByLabel: string; mine: boolean; current: boolean }

export interface InvoiceV1 {
  cardId: CardId;
  invoiceMonth: MonthRef;
  cardName: string;
  role: "owner" | "guest";
  activeShareLabel: string | null; // the other person of the active share; null without one
  totalCents: number;
  visibleItems: InvoiceItemV1[];
  notVisibleSumCents: number; // totalCents = sum(visibleItems) + notVisibleSumCents (NFR3.34)
  guestShareCents: number; // BR6.1 (revisto em 2026-12-09); 0 without an active share
  guestSharePartial: boolean; // BR6.2
  waitingOrganizers: { organizerId: string; name: string }[]; // only organizers the caller sees
  paidCents: number;
  transferredCents: number; // only the active share's guest (BR6.4)
  status: InvoiceStatusV1;
  leftToPayCents: number; // max(0, …) (NFR3.36)
  leftToTransferCents: number;
  payments: InvoicePaymentV1[];
  transfers: InvoiceTransferV1[]; // the active guest's, plus the history for the owner
  canRecordPayment: boolean; // BR5.1: only the owner
  canRecordTransfer: boolean; // BR6.3: owner or guest, only with an active share
}

export interface InvoiceRecordOutcomeV1 { recordId: string; replayed: boolean; overCents: number } // NFR3.36, NFR3.37

export interface CardsPortV1 {
  getClosingDay(cardId: CardId): Promise<Result<{ closingDay: number }>>; // Ledger; NOT_FOUND when the caller cannot use the card
  canUseCard(cardId: CardId): Promise<Result<boolean>>; // Ledger; owner or active guest, not archived
  listMyCards(): Promise<Result<CardV1[]>>; // one read (app.my_cards)
  listMyCardInvites(): Promise<Result<CardInviteV1[]>>; // app.my_card_invites
  createCard(input: { name: string; closingDay: number }): Promise<Result<CardV1>>;
  updateCard(cardId: CardId, input: { name: string; closingDay: number }): Promise<Result<CardV1>>;
  archiveCard(cardId: CardId): Promise<Result<void>>;
  restoreCard(cardId: CardId): Promise<Result<void>>;
  listEligibleGuests(cardId: CardId): Promise<Result<EligibleGuestV1[]>>; // only the owner
  inviteToCard(cardId: CardId, guestPersonId: string): Promise<Result<void>>; // BR2.1, BR2.2
  answerCardInvite(cardId: CardId, answer: "accept" | "refuse"): Promise<Result<void>>; // BR2.3
  cancelInvite(cardId: CardId): Promise<Result<void>>; // BR2.4
  endCardShare(cardId: CardId): Promise<Result<void>>; // BR2.5: owner stops, guest leaves
  getInvoice(cardId: CardId, invoiceMonth: MonthRef): Promise<Result<InvoiceV1>>; // contract 13
  recordPayment(cardId: CardId, invoiceMonth: MonthRef, input: { amountCents: number; paidOn: string; idempotencyKey: string }): Promise<Result<InvoiceRecordOutcomeV1>>;
  deletePayment(paymentId: string): Promise<Result<void>>;
  recordTransfer(cardId: CardId, invoiceMonth: MonthRef, input: { amountCents: number; transferredOn: string; idempotencyKey: string }): Promise<Result<InvoiceRecordOutcomeV1>>;
  deleteTransfer(transferId: string): Promise<Result<void>>;
}
```

**Falhas:**
- `NOT_FOUND` para um cartão, compartilhamento, pagamento ou repasse que a pessoa não pode ver ou mudar (BR1.3, BR2.1, BR4.4, BR5.1, BR6.6).
- `VALIDATION` para nome, dia de fechamento, valor, data no futuro (`date.future`) ou cartão arquivado (`card.archived`).
- `CONFLICT` para convidar quando já há compartilhamento ativo ou convite pendente, para responder, cancelar ou encerrar um estado que já mudou (NFR3.38) e para uma chave de idempotência repetida com outro conteúdo (`idempotency.mismatch`, NFR3.37).

**Decidido no desenho e na geração de código de U5** (tudo acrescenta; nada quebra):
- `cancelInvite`, `deletePayment`, `deleteTransfer` e `listEligibleGuests` entram; `endShare` passa a se chamar `endCardShare`.
- `CardV1.currentInvoice` traz o total e a situação da fatura do mês atual na mesma leitura (NFR1.48, NFR2.38).
- `InvoiceV1` ganha os campos de BR4.6 em cada item, `payments`, `transfers`, `guestSharePartial`, `waitingOrganizers`, `canRecordPayment`, e, para a tela abrir com uma leitura, `cardName`, `role`, `activeShareLabel`, `leftToPayCents`, `leftToTransferCents` e `canRecordTransfer`.
- `recordPayment` e `recordTransfer` devolvem `{ recordId, replayed, overCents }`, para os avisos de BR5.2 e BR6.5.

## 7. Porta de Account (`AccountPortV2`)

**Para que serve:** a mesma da V1, sem os cartões, que passam a ser do Cards. Oferecida por U5.

```typescript
// account/contracts/account-port.v2.ts — owner: Account
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { CurrentPersonV1 } from "@/account/contracts/account-port.v1";

export interface AccountPortV2 {
  getCurrentPerson(): Promise<Result<CurrentPersonV1>>;
  /** U4. "Fazer depois" on the welcome (FR3.2). */
  getWelcomeState(): Promise<Result<{ deferredAt: string | null }>>;
  deferWelcome(): Promise<Result<void>>;
}
```

`listMyCards` e `getCardClosingDay` passam para `CardsPortV1`. A `AccountPortV1` sai quando o Ledger e o WebApp deixarem de usá-la, em U5.

**Em U5 (geração de código):** `getCardClosingDay` e `listMyCards` saem da `AccountPortV1`, com `manage-cards.ts`, `domain/card.ts` e `card-repository.ts`, que passam para `src/cards/`. Como ninguém mais usa os cartões pela porta do Account, a V1 fica só com `getCurrentPerson`, `getWelcomeState` e `deferWelcome`, que são exatamente as operações da V2; o arquivo `account-port.v2.ts` não é criado nesta unidade.

U4 acrescenta `getWelcomeState` e `deferWelcome` à `AccountPortV1`. Esse acréscimo não quebra nada, e a V2 os herda. A gravação passa por `app.defer_my_welcome()` (`coalesce(welcome_deferred_at, now())`, só da própria pessoa) e a marca nunca volta a vazio (BR2.1, BR2.3).

## 8. Porta de Savings (`SavingsPortV1`)

**Para que serve:** as caixinhas da própria pessoa. Oferecida por U6.

```typescript
// savings/contracts/savings-port.v1.ts — owner: Savings
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export interface SavingsBoxV1 { boxId: string; name: string; currentValueCents: number; archived: boolean; }

export interface SavingsPortV1 {
  listMyBoxes(): Promise<Result<SavingsBoxV1[]>>;
  createBox(name: string): Promise<Result<SavingsBoxV1>>;
  /** Allowed above the balance (FR7.4). */
  invest(boxId: string, input: { amountCents: number; occurredOn: string; idempotencyKey: string }): Promise<Result<void>>;
  /** VALIDATION above the box value (FR14.3). */
  redeem(boxId: string, input: { amountCents: number; occurredOn: string; idempotencyKey: string }): Promise<Result<void>>;
  /** Changes only the box (FR14.4). */
  updateValue(boxId: string, valueCents: number): Promise<Result<void>>;
  /** CONFLICT unless the value is zero (FR14.6). */
  archiveBox(boxId: string): Promise<Result<void>>;
  /** PersonalBalance. One entry per month in [from, to]. */
  getMonthlyMovements(from: MonthRef, to: MonthRef): Promise<Result<{ month: MonthRef; investedCents: number; redeemedCents: number }[]>>;
  getBoxesTotal(): Promise<Result<{ totalCents: number }>>;
}
```

## 9. Porta de Benefits (`BenefitsPortV1`)

**Para que serve:** os benefícios VR e VA da própria pessoa. Oferecida por U7.

```typescript
// benefits/contracts/benefits-port.v1.ts — owner: Benefits
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";

export interface BenefitV1 { benefitId: string; kind: "vr" | "va"; name: string; balanceCents: number; archived: boolean; } // balance may be negative (FR15.4)

export interface BenefitsPortV1 {
  listMyBenefits(): Promise<Result<BenefitV1[]>>;
  createBenefit(input: { kind: "vr" | "va"; name: string }): Promise<Result<BenefitV1>>;
  addRecharge(benefitId: string, input: { amountCents: number; rechargedOn: string; idempotencyKey: string }): Promise<Result<void>>;
  archiveBenefit(benefitId: string): Promise<Result<void>>;
  /** WebApp, before calling the Ledger (ADR-015): true only for the caller's own active benefit. */
  isMyActiveBenefit(benefitId: string): Promise<Result<boolean>>;
  /** "Onde gastei" (FR15.3), built on LedgerPortV2.getBenefitUsage. */
  getUsage(benefitId: string, month: MonthRef): Promise<Result<{ organizerId: string; categoryId: string; totalCents: number; count: number }[]>>;
}
```

## 10. Eventos de domínio (mudanças no catálogo AsyncAPI)

**Para que serve:**
- Nenhum evento novo.
- `MembershipEnded` ganha `personId` (Q3), que só existe no mesmo processo e nunca vai para log nem métrica (NFR7).
- `AccountDeleted` e `MembershipEnded` ganham assinantes.

O trecho abaixo é a mudança no `src/platform/events/catalog.asyncapi.yaml`. O resto do catálogo continua igual.

```yaml
# src/platform/events/catalog.asyncapi.yaml — changes only; owner: the publishing component
channels:
  AccountDeleted:
    address: account.deleted.v1
    x-publisher: Account
    x-order: fixed; Organizers first, so every MembershipEnded freezes the split while the person's income sources still exist (ADR-018)
    x-subscribers:
      - 'Organizers: ends memberships, publishes MembershipEnded and OrganizerDeleted; U4 adds step (5), app.delete_my_membership_exits_on_account_deletion()'
      - 'Cards (U5): ends the shares of the person and deletes the person''s cards (replaces "Ledger (U4): apaga os cartões da pessoa")'
      - 'PersonalIncome (U1, U2): deletes sources, amounts, adjustments and one-off income'
      - 'PersonalBalance (U4): deletes the starting wealth'
      - 'Savings (U6): deletes boxes and movements'
      - 'Benefits (U7): deletes benefits and recharges'
  MembershipEnded:
    address: organizers.membership-ended.v1
    x-publisher: Organizers
    x-subscribers:
      - 'IncomeSplit (U1): freezes closed months from the profile income (ADR-016), reading the leaving person from the transaction-local mark left by app.end_membership (contract 16), then deletes the membership''s sharing settings'
      - 'Ledger (U3): after IncomeSplit, calls app.refuse_pending_on_exit, which reads the same mark (contract 16) and refuses the pending expenses named for the membership and its "member confirmed" series (BR6.1, Q2)'
      - 'Cards (U5): when owner and guest of a share no longer share any active organizer, ends the share (reason: no-shared-organizer)'
components:
  messages:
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
              personId:
                type: string
                format: uuid
                description: >
                  Added in U5 (additive, version stays 1), for the Cards subscriber only. The
                  person whose membership ended, read by the Organizers adapter before
                  end_membership clears it (the caller for left and account-deleted; the
                  removed member, visible to the owner, for removed). In-process only; never
                  logged, never in metrics (NFR7). Subscribers that do not know it ignore it.
```

O congelamento de U1 não depende desse campo. Ele lê a pessoa que saiu da marca que o `app.end_membership` deixa na própria transação (contrato 16), porque uma função restrita não confia numa pessoa recebida de quem chama.

**Em U5 (geração de código):** os assinantes do Cards entram no catálogo e no código com os nomes `Cards (U5)`:
- em `AccountDeleted`, no lugar de `Ledger (U4): apaga os cartões da pessoa`, logo depois do Organizers, chamando `app.cards_on_account_deleted()` (ordem do ADR-018);
- em `MembershipEnded`, depois do IncomeSplit e do Ledger, chamando `app.cards_on_membership_ended(membershipId)`, que lê a pessoa da marca do contrato 16, como o congelamento. Por isso o Cards também não usa o campo `personId` do evento, que continua opcional e fora dos registros.

**Falhas:** a falha de qualquer assinante desfaz a transação inteira, inclusive a exclusão de conta. Um teste do registro confere a ordem com `subscribersOf("AccountDeleted")`.

## 11. Renda na Divisão (`app.month_split`, `app.freeze_split_on_exit`)

**Para que serve:** as únicas leituras da renda de outros membros (ADR-005, ADR-016).

**Quem muda cada parte:**
- **U1:** a renda passa a vir das fontes do perfil.
- **U2:** os ajustes entram na renda.
- **U3:** o total dividido passa a somar só `ownership = split`.

```yaml
# shared-schema — owner: IncomeSplit
function: app.month_split(p_organizer_id uuid, p_month text) returns jsonb
security: security definer, search_path '', stable
callers: authenticated, active member of p_organizer_id (else errcode 42501)
input_errors: invalid month -> 22023
reads:
  - app.split_snapshot, app.split_snapshot_share (frozen months)
  - app.income_sharing_settings (consent, visibility)
  - PersonalIncome: income sources, default amounts by month, month adjustments (U2) of each active member
  - Ledger: sum of expenses with ownership 'split' in the month (U3; U1 keeps today's 'split' mark)
member_income_rule: sum over the member's sources in force in the month of coalesce(adjustment, default); one-off income never counts (FR5.1). From U2, app.person_month_incomes (internal, no role executes it) sums the adjustments and answers a row for a person and month if and only if she has a source in force (income 0 when every source was adjusted to zero)
readiness_u2: a member is ready with a source in force in the month and the consent (BR3.6); a ready member with income 0 gets 0% and share 0; the split waits ('missing', 'no-income' for everyone) when the incomes of every member add up to zero; 'no-consent' comes before the zero income
returns:
  status: frozen | missing | no-split | complete
  splitTotalCents: integer
  members:
    - membershipId: uuid
      label: text
      reported: boolean           # ready (source in force and consent) and the incomes add up to more than zero
      missingReason: no-income | no-consent | null
      proportionBasisPoints: integer | null   # only when every member reported
      shareCents: integer | null              # only when splitTotalCents > 0
      incomeCents: integer | null             # ONLY for members whose visibility is 'amount'
never_returns: income of members whose visibility is 'proportion'; any source name, source count, per-source value or adjustment (incomeCents is only the member's month total)
---
function: app.freeze_split_on_exit(p_membership_id uuid, p_reason text) returns integer   # signature unchanged; body changed in U1 and U2
security: security definer, search_path '', volatile
callers:
  - reason left | removed | account-deleted: the IncomeSplit subscriber of MembershipEnded, for a membership ended in this same transaction; a repetition returns 0; an ended membership from another transaction that still has sharing settings -> 42501
  - reason consent-withdrawn: the person herself, for her own active membership, through app.withdraw_income_consent(p_organizer_id uuid) (kept unchanged; IncomeSplit owns it)
input_errors: reason outside the four values -> 22023
leaving_person: for an ended membership, read from the transaction-local mark set by app.end_membership (contract 16); for consent-withdrawn, the membership's own person; never a parameter
behaviour: freezes every closed month where all members of that instant (active ones plus the one leaving) are ready (U2, BR3.6: a source in force and the consent) and their incomes add up to more than zero, from the profile income at that moment (sources in U1; sources + adjustments from U2); stores proportions and shares, never income; then deletes the membership's sharing settings (consent and visibility). Profile income is never deleted here, because it belongs to PersonalIncome
returns: number of months frozen; never an income
ordering: in AccountDeleted it runs (inside the Organizers reaction) before PersonalIncome deletes the person's sources (ADR-018)
balance_summary (U4, Step 22; NFR1.7, NFR1.16): the freeze does not invalidate the stored balance summary. Before its writes it turns on the transaction-local mark app.balance_freezing (a plain assignment, not one more statement) and turns it off after them, so the invalidation triggers of app.split_snapshot, app.split_snapshot_share and app.income_sharing_settings skip; it does so only for left, removed and account-deleted (the app.membership trigger of app.end_membership, in the same transaction, already invalidated the organizer from the start) and for consent-withdrawn called through app.withdraw_income_consent. Same signature, refusals, locks and statements as U2
---
function: app.withdraw_income_consent(p_organizer_id uuid) returns integer   # U6; body changed in U4 (Step 22), signature and privileges unchanged
behaviour: for the caller's active membership in the organizer (else 42501), invalidates the organizer's stored balance summaries from the start (outside the freeze), then calls app.freeze_split_on_exit(..., 'consent-withdrawn') with the transaction-local mark app.balance_consent_invalidated on; returns the months frozen. A direct call of the freeze with consent-withdrawn keeps the invalidation through the triggers
---
function: app.my_month_split_targets(p_month date) returns table (organizer_id uuid, organizer_name text, frozen boolean)   # U2 (BR3.5), additive
security: security definer, search_path '', stable, plpgsql (one query by return query)
callers: authenticated (else no execute); without auth.uid() -> 42501
returns: one row per shared organizer where the caller has an active membership and the consent, created in p_month or before; frozen says whether p_month is frozen there
never_returns: income, proportion, share, other members, organizers without the caller's consent or that she left
---
function: app.my_month_splits(p_from text, p_to text) returns table (organizer_id uuid, month text, status text, proportion_basis_points integer, share_cents bigint, has_split_expenses boolean, missing jsonb)   # U4 (BR3.2, BR6.3; NFR2.25), additive
security: security definer, search_path '', stable, plpgsql
callers: authenticated (else no execute); without auth.uid() -> 42501; malformed month or inverted range -> 22023
reads: private.my_membership_windows() (active windows of shared organizers) and app.month_split for each window and month; in a frozen month, the caller's share is looked up in app.split_snapshot_share by any membership of hers in the organizer (the active one or one in app.membership_exit), which covers leaving and coming back in the same month
returns: status in the order of BR3.2 (frozen, no-split when fewer than 2 active members, waiting, complete); the caller's own proportion and share; has_split_expenses = splitTotalCents > 0; missing as [{label, reason, isCaller}]
never_returns: incomeCents, nor the proportion or share of another member
---
function: app.my_left_month_splits(p_from text, p_to text) returns table (organizer_id uuid, month text, status text, proportion_basis_points integer, share_cents bigint)   # U4 (BR3.3; NFR2.24), additive
security: security definer, search_path '', stable
callers: authenticated (else no execute); without auth.uid() -> 42501; malformed month or inverted range -> 22023
reads: the ended windows of private.my_membership_windows() and app.split_snapshot / app.split_snapshot_share of that membership
returns: for each ended window and month up to ended_month: 'frozen' with that membership's proportion and share, or 'not-frozen' without them
never_returns: other members, income, labels or names; months after the exit
---
note: U4 (ADR-012) — a freeze (app.split_snapshot, app.split_snapshot_share), a consent (app.income_sharing_settings) and a change of income invalidate the stored balance summary of the people it touches (contract 5); app.month_split itself is unchanged and stays the only reader of incomes
```

**Mudança que quebra?** Não. A assinatura e quem pode chamar continuam os da primeira entrega. Muda o que a função lê: a renda vem do perfil, e a pessoa que saiu vem da marca do contrato 16. Muda também o que ela apaga: só as preferências, porque a renda por vínculo deixa de existir. O teste de integração da função cobre os quatro motivos, a repetição e o congelamento de quem saiu com renda só no perfil.

## 12. "De quem é" e confirmação (Ledger)

**Para que serve:** os campos do "de quem é" e os caminhos do banco que os escrevem (ADR-014). Criado por U3. U5 acrescenta o cartão e U7 o benefício às cópias.

```yaml
# shared-schema — owner: Ledger
columns:   # app.transaction, app.recurring_series, app.installment_purchase
  ownership: text check (ownership in ('split','author','member')) null   # null only in personal organizers
  owner_membership_id: uuid null references app.membership   # required when ownership = 'member'; must be an active member of the same organizer, other than the author
  confirmation_status: text check (confirmation_status in ('pending','confirmed','refused')) null   # non-null iff ownership = 'member'
  confirmation_answered_at: timestamptz null
  confirmation_revision: integer not null default 0   # U3 (NFR3.16): +1 when ownership, owner_membership_id or a reopen column changes (NFR3.23)
  card_id: uuid null          # U5 (installment purchases already had it); app.transaction: references app.card on delete set null
  closing_day_used: integer null   # U5, app.transaction only: check 1..31; the closing day of the card when written
  invoice_month: text null    # U5; 'YYYY-MM' computed from the card closing day (app.invoice_month), written only by the card trigger
  counting_month: date not null    # U5, app.transaction only (Q1 of the U5 NFR design): coalesce(invoice_month, month of occurred_on); written only by the card trigger
  u5_checks: (closing_day_used is null) = (invoice_month is null); card_id is null or closing_day_used is not null
  u5_privileges: grant update (card_id) on app.transaction to authenticated; closing_day_used, invoice_month and counting_month are always overwritten by app.transaction_card_guard
  u5_triggers: app.transaction_card_guard and app.installment_purchase_card_guard (security invoker; steps (1) to (7) and (1) to (5) of NFR2.34), replacing installment_purchase_card_change
  paid_with_benefit_id: uuid null   # U7
migration_u3: split_mode 'split' -> ownership 'split'; 'individual' -> 'author'; split_mode dropped after the code stops reading it (a later delivery); while it exists, a trigger keeps split_mode and ownership in step, ownership wins (BR8.4)
privileges: >
  grant update (ownership, owner_membership_id) on the three tables to authenticated;
  no UPDATE on confirmation_status, confirmation_answered_at nor confirmation_revision
rules:   # decided in the database by the <table>_ownership_guard triggers (security invoker), through app.decide_confirmation
  - BR3.1: creating or changing to 'member' sets confirmation_status 'pending'
  - BR3.2: description, category and card never change the status
  - BR3.3 (a): the named person changing the amount or date of her own confirmed expense keeps it 'confirmed'
  - BR3.3 (b): the writer naming herself sets it 'confirmed' at once
  - BR3.4: changing amount, date or owner of a confirmed 'member' expense sets it back to 'pending' (FR6.7)
  - BR3.5: naming a membership that ended sets it 'refused'
---
function: app.decide_confirmation(...) returns (status, answered_at)
security: immutable, pure; the same table of cases as decideConfirmation in TypeScript (equivalence test, NFR8.7)
---
function: app.ledger_write_context(p_organizer_id uuid, p_named_membership_id uuid) returns table (writer_membership_id uuid, named_active boolean)
security: security definer, search_path ''
callers: authenticated with an active membership in the organizer (else 42501); locks the named membership for share (NFR3.17)
---
function: app.answer_expense_confirmation(p_kind text, p_id uuid, p_answer text, p_revision integer) returns integer
security: security definer, search_path '', volatile
callers: authenticated, whose active membership is owner_membership_id of the expense (else 42501, also without a session, for the author, another member, an ex-member or a non-member)
input_errors: p_kind not in ('transaction','series','purchase') or p_answer not in ('confirmed','refused') -> 22023; expense not 'pending' or p_revision <> confirmation_revision -> 40001
locks: the named membership for share, the answered row for update, its series or purchase, then the group by id for update (NFR3.15)
behaviour: >
  sets confirmation_status and confirmation_answered_at only, through the transaction-local mark
  app.ledger_confirmation_write (on and off, also on error); applies to the group of BR5.2: the
  row, its series or purchase, and every occurrence or installment of the same parent still
  'member', with the same owner and 'pending' (an occurrence changed "só este mês" stays out);
  returns how many rows changed
---
function: app.refuse_pending_on_exit(p_membership_id uuid) returns integer
security: security definer, search_path ''; executable by authenticated only
guard: the one of app.freeze_split_on_exit: the membership ended in this transaction and the mark app.membership_end.m<id> exists (contract 16), else 42501; a repetition returns 0
behaviour: the 'pending' rows of the three tables named for the membership and its 'member confirmed' series become 'refused' (BR6.1, Q2); occurrences and installments already written stay as they are (BR6.2)
---
functions:
  - app.ensure_series_month(p_organizer_id uuid, p_month text) returns integer   # changed in U3, U7
  - app.write_installments(p_purchase_id uuid) returns void                      # changed in U3, U5
  - private.split_expense_total(p_organizer_id uuid, p_months text[])            # changed in U3: ownership = 'split' only (BR7.1)
change: copy ownership, owner_membership_id, confirmation_status, confirmation_answered_at and confirmation_revision (and paid_with_benefit_id in U7; card_id and invoice_month in U5) from the series or purchase to each row they write, with the mark on and off
```

## 13. Fatura (`app.card_invoice`)

**Para que serve:** a única leitura das compras de um cartão através dos organizadores (ADR-013). Oferecida por U5.

```yaml
# shared-schema — owner: Cards
function: app.card_invoice(p_card_id uuid, p_invoice_month text) returns jsonb
security: security definer, search_path '', stable
callers: authenticated who is the card owner, or the guest of an active share (else 42501; invited, refused and ended shares get 42501)
input_errors: invalid month -> 22023
reads: Ledger purchases with card_id = p_card_id and invoice_month = p_invoice_month in every organizer; Cards payments and transfers
returns:   # U5 (NFR2.31): a closed list of keys; the integration test compares the answer's keys with it
  totalCents: integer
  visibleItems:   # purchases in shared organizers the caller is an active member of, plus the caller's own Pessoal
    - transactionId, occurredOn, description, categoryId, amountCents, installment, organizerId, organizerName, organizerKind, ownership, ownerDisplayName, confirmationStatus
  notVisibleSumCents: integer      # one sum of every purchase not in visibleItems: the other person's Pessoal and organizers the caller is not an active member of
  guestShareCents: integer         # BR6.1, revised 2026-12-09; 0 without an active share
  guestSharePartial: boolean       # BR6.2
  waitingOrganizers:               # BR6.2: only organizers the caller is an active member of
    - organizerId, name
  paidCents: integer
  transferredCents: integer        # only the active share's guest (BR6.4)
  status: open | partially-paid | paid
  payments:
    - paymentId, paidOn, amountCents, mine
  transfers:                       # the active guest's; the owner also gets the history (current false)
    - transferId, transferredOn, amountCents, recordedByLabel, mine, current
internal: private.month_split_core (the body of app.month_split without the caller guard, with leftoverRank) and private.split_cents_by_shares (NFR3.35), never granted to a client role
sum_mismatch: raises P0003 when totalCents differs from the visible items plus notVisibleSumCents (NFR7.24)
invariant: totalCents = sum(visibleItems.amountCents) + notVisibleSumCents
never_returns: description, category, date, organizer, amount per item, count or any breakdown of the purchases inside notVisibleSumCents (FR12.2); never which other organizers exist
```

## 16. Pessoa do vínculo encerrado (`app.end_membership`)

**Para que serve:** deixar o congelamento de U1 achar a renda de quem saiu, sem guardar essa ligação depois da transação. Mudado por U1.

```yaml
# shared-schema — owner: Organizers
function: app.end_membership(p_membership_id uuid, p_reason text) returns boolean   # signature unchanged
change_u1: before clearing person_id, sets a transaction-local mark (set_config(..., true), the same mechanism as app.account_deleting) keyed by the membership, holding the person of the membership
readers: app.freeze_split_on_exit (U1) and app.refuse_pending_on_exit (U3), in the same transaction
lifetime: ends with the transaction; never stored in a table, never returned, never logged
unchanged: callers, reasons (left, removed, account-deleted), errors and the clearing of person_id, display_name and last_used_at
change_u4: for reasons left and removed, with person_id present, also inserts the row of app.membership_exit (membership_id, person_id, organizer_id, ended_month) before the update that clears person_id, at the point where it sets the mark; account-deleted writes no row; the mark stays transaction-local (NFR-design Q1)
---
table: app.membership_exit   # U4, owner: Organizers
columns: membership_id uuid primary key references app.membership(id) on delete cascade; person_id uuid not null references app.user_profile(person_id) (no cascade); organizer_id uuid not null references app.organizer(id); ended_month date not null
access: RLS enabled and forced; membership_exit_select_own (person_id = auth.uid()); authenticated has SELECT only; no client role writes
readers: private.my_membership_windows(), the only source of the windows of app.my_share_inputs, app.my_month_splits and app.my_left_month_splits
```

O teste de integração confere que a marca não existe numa transação nova e que o congelamento de quem foi removido pela dona lê a renda da pessoa certa.

## 14. Benefício do gasto (`app.check_paid_with_benefit`)

**Para que serve:** garantir no banco que só se paga com o próprio benefício e só em Só minha (ADR-015). Oferecido por U7.

```yaml
# shared-schema — owner: Ledger (trigger); reads a Benefits table
trigger: before insert or update of paid_with_benefit_id, ownership, card_id on app.transaction, app.recurring_series
function: app.check_paid_with_benefit() returns trigger
security: security definer, search_path ''
rule: when paid_with_benefit_id is not null, the benefit exists, is not archived, belongs to the person of the author membership, ownership is 'author' or the organizer is personal, and card_id is null
error: violation -> 23514 (check_violation); the adapter returns VALIDATION
never_returns: nothing; reads only the benefit's owner and archived flag
```

## 15. Exclusão dos dados da pessoa (`app.delete_my_*_on_account_deletion`)

**Para que serve:** cada componente apaga as próprias tabelas na reação a `AccountDeleted`, pelo mesmo caminho liberado por `app.account_deleting` que a primeira entrega usa.

```yaml
# shared-schema — owner: each component, for its own tables
functions:
  - app.delete_my_income_on_account_deletion()          # U1 (sources, amounts), U2 (adjustments, one-offs)
  - app.delete_my_balance_summary_on_account_deletion()  # U4 (PersonalBalance, ADR-012): the stored summary and the invalidation marks (app.balance_dirty_log, Step 22); first step of the PersonalBalance reaction, before the starting wealth
  - app.delete_my_starting_wealth_on_account_deletion()  # U4 (PersonalBalance)
  - app.delete_my_membership_exits_on_account_deletion() # U4 (Organizers): step (5) of the Organizers reaction, after ending the memberships
  - app.delete_my_cards_on_account_deletion()            # U5 leaves it in the database without a caller (NFR10.10); replaced by app.cards_on_account_deleted()
  - app.cards_on_account_deleted()                       # U5 (Cards, NFR2.35): ends the shares where the person is the guest (account-deleted, guest emptied), empties her transfers' person columns, then deletes her cards with their shares, payments and transfers
  - app.delete_my_savings_on_account_deletion()          # U6
  - app.delete_my_benefits_on_account_deletion()         # U7
security: security definer, search_path ''
callers: authenticated, only while app.account_deleting is set for the caller in this transaction (else 42501)
behaviour: deletes only rows of auth.uid(); returns void. The income one (U2) deletes, in this order, the one-off incomes, the month adjustments, the default amounts and the sources
```

## Regras de dono e de mudança

- **Dono.** O componente provedor é dono da porta, dos eventos que publica e das suas funções restritas. Só a unidade que está construindo aquele componente muda o contrato. Cada mudança entra por pull request em `develop`, com o CI verde (`team.md`).
- **Mudança que acrescenta.** Um campo opcional, uma operação nova ou um assinante novo não mudam a versão. Quem consome ignora campos que não conhece. Exemplos nesta mudança:
  - `personId` em `MembershipEnded`;
  - os acréscimos de U3, U5 e U7 à `LedgerPortV2`;
  - os acréscimos de U2 à `PersonalIncomePortV1`.
- **Mudança que quebra (Q1).** Cria uma versão nova ao lado da atual. A unidade que cria a V2 troca todos os consumidores dela no mesmo trabalho, e o TypeScript estrito mostra o que falta trocar. A V1 é apagada num pull request próprio quando nada mais a usa. Nesta mudança:

  | V1 que sai | V2 que entra | Unidade |
  |---|---|---|
  | `LedgerPortV1` (entradas, `splitMode`) | `LedgerPortV2` | U1 |
  | `MonthlyOverviewPortV1` (entradas menos gastos) | `MonthlyOverviewPortV2` | U4 |
  | `AccountPortV1` (cartões) | `AccountPortV2` | U5 |

- **Publicação.** Como todas as unidades são publicadas juntas, nunca há dois deploys com versões diferentes ao mesmo tempo.
- **Funções restritas (Q2).** Mudar parâmetros, colunas devolvidas, quem pode chamar ou o que nunca devolvem é mudança que quebra. A unidade troca o adaptador no mesmo pull request, e o teste de integração da função confere o que ela nunca devolve. As regras que existem em TypeScript e SQL têm teste de equivalência:
  - renda do mês;
  - mês da fatura;
  - minha parte.
- **Eventos.** Um assinante novo atualiza o `x-subscribers` do catálogo e o teste do catálogo no mesmo pull request, na posição do ADR-018.
- **Fora dos contratos.** Nenhum componente lê ou escreve tabela de outro fora das funções restritas listadas aqui. As políticas de RLS continuam consultando a tabela de vínculos do Organizers, como na primeira entrega.

## Perguntas em aberto

| Contract | Question | Blocks |
|---|---|---|
| 6. `CardsPortV1`, 13. `app.card_invoice` | Como entra na `guestShareCents` a compra que a convidada faz no próprio Pessoal, no cartão do dono (FR13.4)? Ficou em aberto nos esboços refinados. | U5 |
| 2. `ShareInputV2.month` | Uma compra no cartão feita num organizador de que a pessoa saiu antes do mês da fatura conta em que mês e em qual cota (congelada ou não)? | U5 |
| 5. `PersonalBalancePortV1` | `getMonthBalance` calcula na leitura. Se o teste de desempenho de U4 passar do critério do ADR-012, a porta continua igual, mas ganha um resumo guardado por mês, invalidado a partir do mês mudado. Onde fica a invalidação? | U4 |
| 10. `MembershipEnded.personId` | Conferir que nenhum log do barramento serializa o payload antes de o campo entrar. | U5 |

**Decididas nesta revisão:**
- A renda que aparece para quem mostra o valor (`amount`) é só o total do mês. O número de fontes, o nome e o valor de cada fonte e os ajustes nunca saem da `app.month_split` (contrato 11).
- O congelamento acha a pessoa que saiu pela marca do `app.end_membership`, já em U1 (contrato 16). O `personId` do evento serve só ao Cards, em U5.
- A fatura soma num só valor tudo o que quem chama não pode ver, e o total fecha com os itens visíveis (contrato 13).
