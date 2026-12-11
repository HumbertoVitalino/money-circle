// Perfil > Rendimentos, server side (intent 261206, U1: F1–F4). Create, change, end and delete a
// source of the person's own income. Each one checks the origin and the session, validates the
// input at the boundary and is logged and measured as "income_source.*", never with the name,
// the amount or an identifier (BR5.3, AC7.1.4, NFR14.3). U2 (F2–F5): the save of R4
// ("income_source.adjust"), "Voltar ao padrão" ("income_source.clear_adjustment") and the one-off
// incomes ("income_one_off.add", "income_one_off.remove"), logged the same way (BR4.2, NFR7.9).
import { z } from "zod";
import {
  addOneOffFor,
  changeSourceFor,
  clearAdjustmentFor,
  createSourceFor,
  deleteSourceFor,
  endSourceFor,
  removeOneOffFor,
  saveMonthIncomeFor,
} from "@/app/_server/personal-income-use-cases";
import type {
  IncomeSourceV1,
  OneOffIncomeV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { failedLine } from "@/personal-income/domain/income-source";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  type ActionFailureKind,
  type ActionResult,
  type AppDeps,
  guarded,
} from "../../app-handlers";
import { incomeSourceMessage } from "../../messages";

// Bounds what reaches the domain, which checks the 60 characters of a name (BR1.1), the amount
// (BR1.2) and the months (BR1.3, BR1.7). The amount is integer cents, never a float.
const name = z.string().max(1_000);
const amountCents = z.number().int();
const month = z.string().max(7);
const target = z.object({ sourceId: z.uuid() });
const createInput = z.object({ name, defaultCents: amountCents, startMonth: month });
const changeInput = target.extend({ defaultCents: amountCents });
const endInput = target.extend({ fromMonth: month });

function fromResult<T>(result: Result<T>): ActionResult<T> {
  if (result.ok) return { ok: true, value: result.value };
  const { code, reason } = result.error;
  const kind: ActionFailureKind = code === "NOT_FOUND" ? "not_found" : "validation";
  return { ok: false, kind, reason, message: incomeSourceMessage(reason) };
}

function handle<Input, Output>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<Output>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<Output>> =>
    guarded(route, deps, async (identity: Identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          kind: "validation",
          reason: "input",
          message: incomeSourceMessage("input"),
        };
      }
      return fromResult(await run(identity, parsed.data));
    });
}

// U2 (R4, R5). The month is "AAAA-MM", each line an amount in integer cents or null (back to the
// default); the batch is bounded here and the domain checks every rule (BR1.1–BR1.9, BR2.1–BR2.4).
const lineAmount = amountCents.nullable();
const saveMonthInput = z.object({
  month,
  lines: z.array(z.object({ sourceId: z.string().max(64), amountCents: lineAmount })).max(100),
});
const clearInput = target.extend({ month });
const addOneOffInput = z.object({
  receivedOn: z.string().max(10),
  amountCents,
  description: z.string().max(1_000),
  idempotencyKey: z.string().max(64),
});
const oneOffTarget = z.object({ oneOffId: z.uuid() });

/**
 * The answer of the save of R4: a failure may name the line it refers to (BR1.8), so the screen
 * keeps every typed value and shows the message next to that line.
 */
export type MonthSaveResult = ActionResult<void> & { line?: number };

export const handleSaveMonthIncome = async (
  raw: unknown,
  deps: AppDeps,
): Promise<MonthSaveResult> => {
  const failure: { line: number | null } = { line: null };
  const result = await handle<z.infer<typeof saveMonthInput>, void>(
    "income_source.adjust",
    saveMonthInput,
    async (session, input) => {
      const saved = await saveMonthIncomeFor(session, input);
      if (!saved.ok) failure.line = failedLine(saved.error);
      return saved;
    },
  )(raw, deps);
  return result.ok || failure.line === null ? result : { ...result, line: failure.line };
};
export const handleClearAdjustment = handle<z.infer<typeof clearInput>, void>(
  "income_source.clear_adjustment",
  clearInput,
  clearAdjustmentFor,
);
export const handleAddOneOff = handle<z.infer<typeof addOneOffInput>, OneOffIncomeV1>(
  "income_one_off.add",
  addOneOffInput,
  addOneOffFor,
);
export const handleRemoveOneOff = handle<z.infer<typeof oneOffTarget>, void>(
  "income_one_off.remove",
  oneOffTarget,
  removeOneOffFor,
);

export const handleCreateIncomeSource = handle<z.infer<typeof createInput>, IncomeSourceV1>(
  "income_source.create",
  createInput,
  createSourceFor,
);
export const handleChangeIncomeSource = handle<z.infer<typeof changeInput>, IncomeSourceV1>(
  "income_source.change",
  changeInput,
  changeSourceFor,
);
export const handleEndIncomeSource = handle<z.infer<typeof endInput>, void>(
  "income_source.end",
  endInput,
  endSourceFor,
);
export const handleDeleteIncomeSource = handle<z.infer<typeof target>, void>(
  "income_source.delete",
  target,
  deleteSourceFor,
);
