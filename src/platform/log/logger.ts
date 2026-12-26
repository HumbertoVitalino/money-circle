// Structured request log (observability-design.md, NFR13.1, NFR13.3): one JSON line per server
// request on stdout, read by the Vercel logs. The field list is closed: anything else is dropped
// before writing, so a name, email, amount, description, token or password never reaches the
// log, even if a caller tries. Error messages and stacks are never written, only the error type.

export type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  ts: string;
  level: LogLevel;
  correlationId: string;
  route: string;
  outcome: string;
  errorType?: string;
  durationMs: number;
  /** U4: how many rows a step wrote, only as a number (month.ensure, observability-design). */
  count?: number;
  /** Intent 261206, U4 (NFR7.18): the block of the panel a dashboard.read line is about. */
  block?: DashboardBlock;
  /** Intent 261206, U4 (NFR7.18): the first write of the starting wealth, or a change. */
  created?: boolean;
  /** Intent 261206, U4 (NFR7.19): the month of a balance defect, "YYYY-MM". */
  month?: string;
  /** Intent 261206, U4 (NFR7.19): the organizers of a balance defect, only ids, at most 20. */
  organizerIds?: string[];
  /** Intent 261206, U5 (NFR7.22): the card of a Cards code, only its id. */
  cardId?: string;
  /** Intent 261206, U5 (NFR7.23): the answer of card_share.answer. */
  accepted?: boolean;
  /** Intent 261206, U5 (NFR7.23): a payment or transfer repeated by the same key. */
  replayed?: boolean;
  /** Intent 261206, U5 (NFR7.23): why a share ended (card_share.end, card_share.auto_end). */
  endReason?: CardShareEndReasonLogged;
  /** Intent 261206, U6 (NFR7.27): the box of a savings.* code, only its id. */
  boxId?: string;
  /** Intent 261206, U6 (NFR7.27): the movement of a savings.* code, only its id. */
  movementId?: string;
  /** Intent 261206, U7 (NFR7.30): the benefit of a benefits.* code, only its id. */
  benefitId?: string;
  /** Intent 261206, U7 (NFR7.30): the recharge of a benefits.* code, only its id. */
  rechargeId?: string;
}

/** Intent 261206, U5: the reasons a share ends (BR2.5, BR2.6, BR8.2). */
export type CardShareEndReasonLogged =
  "owner-stopped" | "guest-left" | "no-shared-organizer" | "account-deleted";

const END_REASONS = new Set<string>([
  "owner-stopped",
  "guest-left",
  "no-shared-organizer",
  "account-deleted",
]);
/** Intent 261206, U5 (NFR7.22): the prefixes of the Cards codes. */
const CARDS_ROUTE = /^(card|card_share|invoice|invoice_payment|invoice_transfer)\./;

/** Intent 261206, U4 (NFR7.18): the blocks of the panel. Intent 261220 adds "first-steps". */
export type DashboardBlock =
  "balance" | "organizers" | "categories" | "expenses" | "pending" | "first-steps";

const BLOCKS = new Set<string>([
  "balance",
  "organizers",
  "categories",
  "expenses",
  "pending",
  "first-steps",
]);
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** NFR7.18: the most organizer ids one line carries. */
export const MAX_LOGGED_ORGANIZER_IDS = 20;

const LEVELS = new Set<LogLevel>(["info", "warn", "error"]);
const CORRELATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Route names are code constants such as "action:recordTransaction", "route:auth/confirmar"
// or, for the category, organizer, invitation, membership, transaction, series, installment,
// card, month, overview, split and income actions, "category.create", "organizer.switch",
// "invitation.email_failed", "transaction.record", "month.ensure", "overview.export",
// "split.freeze", "income.visibility" (NFR13.7, NFR13.9, NFR13.11, NFR13.12, NFR13.13). U7 adds
// the auth, policy and account prefixes: "auth.google", "auth.recovery_request",
// "auth.password_reset", "auth.sign_out", "policy.accept", "account.give_up" and
// "account.delete" (NFR13.15). Intent 261206, U1 (NFR7.3) adds the income_source prefix of
// Perfil > Rendimentos, "income_source.create", "income_source.change", "income_source.end" and
// "income_source.delete", and "split.consent"; "income.save" is gone with the income per
// membership. U2 (NFR7.9) adds "income_source.adjust" and "income_source.clear_adjustment" and the
// income_one_off prefix, "income_one_off.add" and "income_one_off.remove". U3 (NFR7.13) adds
// "transaction.ownership", which replaces the "transaction.split_mode" of the first delivery (the
// code the logs show before U3), "transaction.confirm" and "transaction.refuse". U4 (NFR7.18)
// adds the starting_wealth, welcome, dashboard and balance prefixes: "starting_wealth.set",
// "welcome.defer", "dashboard.read", "balance.sum_mismatch" and "balance.overflow"; the stored
// summary of ADR-012 adds "balance.summary_save_failed". U5 (NFR7.23) adds the card_share,
// invoice, invoice_payment and invoice_transfer prefixes: "card_share.invite",
// "card_share.answer", "card_share.cancel", "card_share.end", "card_share.auto_end",
// "invoice.read", "invoice.sum_mismatch", "invoice_payment.record", "invoice_payment.delete",
// "invoice_transfer.record" and "invoice_transfer.delete"; "card.update" replaces the
// "card.rename" of the first delivery (the code the logs show before U5). U6 (NFR7.28) adds the
// savings prefix: "savings.create", "savings.rename", "savings.update_value", "savings.archive",
// "savings.restore", "savings.invest", "savings.redeem", "savings.delete_movement",
// "savings.list" and "savings.movements". U7 (NFR7.30) adds the benefits prefix:
// "benefits.create", "benefits.rename", "benefits.archive", "benefits.restore",
// "benefits.recharge", "benefits.delete_recharge", "benefits.recharges" and "benefits.usage".
// Intent 261220 adds the first_steps prefix: "first_steps.choose" and "first_steps.dismiss".
const ROUTE =
  /^((action|route|api|page):[A-Za-z0-9/_-]{1,80}|(category|organizer|invitation|membership|transaction|series|installment|card_share|card|month|overview|split|income_source|income_one_off|income|auth|policy|account|starting_wealth|welcome|dashboard|balance|invoice_payment|invoice_transfer|invoice|savings|benefits|first_steps)\.[a-z_]{1,40})$/;
// "ok", "unexpected", "email_failed" (invitation emails, U3) or a DomainError / limiter code.
const OUTCOME = /^(ok|unexpected|email_failed|[A-Z][A-Z_]{1,39})$/;
/** Outcomes that carry the type of their error. */
const WITH_ERROR_TYPE = new Set(["unexpected", "email_failed"]);
const ERROR_TYPE = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;

export type LogSink = (line: string) => void;

const stdoutSink: LogSink = (line) => {
  process.stdout.write(`${line}\n`);
};

/** Keeps only the allowed fields, each with a safe value. */
export function sanitizeLogEntry(input: Record<string, unknown>): LogEntry {
  const level = LEVELS.has(input.level as LogLevel) ? (input.level as LogLevel) : "info";
  const ts =
    typeof input.ts === "string" && !Number.isNaN(Date.parse(input.ts))
      ? input.ts
      : new Date().toISOString();
  const correlationId =
    typeof input.correlationId === "string" && CORRELATION_ID.test(input.correlationId)
      ? input.correlationId
      : "unknown";
  const route =
    typeof input.route === "string" && ROUTE.test(input.route) ? input.route : "unknown";
  const outcome =
    typeof input.outcome === "string" && OUTCOME.test(input.outcome) ? input.outcome : "unexpected";
  const duration =
    typeof input.durationMs === "number" && Number.isFinite(input.durationMs)
      ? input.durationMs
      : 0;
  const entry: LogEntry = {
    ts,
    level,
    correlationId,
    route,
    outcome,
    durationMs: Math.max(0, Math.round(duration)),
  };
  if (WITH_ERROR_TYPE.has(outcome)) {
    entry.errorType =
      typeof input.errorType === "string" && ERROR_TYPE.test(input.errorType)
        ? input.errorType
        : "Error";
  }
  if (typeof input.count === "number" && Number.isSafeInteger(input.count) && input.count >= 0) {
    entry.count = input.count;
  }
  // Intent 261206, U4 (NFR7.18, NFR7.19): each new field only on the codes it is for and with the
  // shape it is for; anything else is dropped, so no amount, name or free text reaches the line
  // through them, and the codes of earlier units keep their lines as they were (NFR7.9).
  if (
    route.startsWith("dashboard.") &&
    typeof input.block === "string" &&
    BLOCKS.has(input.block)
  ) {
    entry.block = input.block as DashboardBlock;
  }
  if (route.startsWith("starting_wealth.") && typeof input.created === "boolean") {
    entry.created = input.created;
  }
  const defect = route.startsWith("balance.");
  const cards = CARDS_ROUTE.test(route);
  if ((defect || cards) && typeof input.month === "string" && MONTH.test(input.month)) {
    entry.month = input.month;
  }
  // Intent 261206, U5 (NFR7.22, NFR7.23): only on the Cards codes; never an amount, a name or a
  // person's id.
  if (cards && typeof input.cardId === "string" && UUID.test(input.cardId)) {
    entry.cardId = input.cardId;
  }
  if (route === "card_share.answer" && typeof input.accepted === "boolean") {
    entry.accepted = input.accepted;
  }
  if (
    (route === "invoice_payment.record" || route === "invoice_transfer.record") &&
    typeof input.replayed === "boolean"
  ) {
    entry.replayed = input.replayed;
  }
  if (
    (route === "card_share.end" || route === "card_share.auto_end") &&
    typeof input.endReason === "string" &&
    END_REASONS.has(input.endReason)
  ) {
    entry.endReason = input.endReason as CardShareEndReasonLogged;
  }
  // Intent 261206, U6 (NFR7.27): only on the Savings codes, only ids; never a box name or a value.
  if (route.startsWith("savings.")) {
    if (typeof input.boxId === "string" && UUID.test(input.boxId)) entry.boxId = input.boxId;
    if (typeof input.movementId === "string" && UUID.test(input.movementId)) {
      entry.movementId = input.movementId;
    }
  }
  // Intent 261206, U7 (NFR7.30): only on the Benefits codes, only ids; never a name or a value.
  if (route.startsWith("benefits.")) {
    if (typeof input.benefitId === "string" && UUID.test(input.benefitId)) {
      entry.benefitId = input.benefitId;
    }
    if (typeof input.rechargeId === "string" && UUID.test(input.rechargeId)) {
      entry.rechargeId = input.rechargeId;
    }
  }
  if (
    defect &&
    Array.isArray(input.organizerIds) &&
    input.organizerIds.length <= MAX_LOGGED_ORGANIZER_IDS &&
    input.organizerIds.every((id) => typeof id === "string" && UUID.test(id))
  ) {
    entry.organizerIds = [...(input.organizerIds as string[])];
  }
  return entry;
}

/** Writes one sanitized JSON line. Never throws: a logging failure never breaks a request. */
export function writeLog(input: Record<string, unknown>, sink: LogSink = stdoutSink): void {
  try {
    sink(JSON.stringify(sanitizeLogEntry(input)));
  } catch {
    // Nothing else to do: the request must not fail because of the log.
  }
}

/** The class name of an error, for `errorType`. Never its message. */
export function errorTypeOf(error: unknown): string {
  if (error instanceof Error) {
    const name = error.name && error.name !== "Error" ? error.name : error.constructor?.name;
    return name && ERROR_TYPE.test(name) ? name : "Error";
  }
  return "NonError";
}
