// Perfil > Rendimentos, server side (intent 261206, U1: F1–F4). Create, change, end and delete a
// source of the person's own income. Each one checks the origin and the session, validates the
// input at the boundary and is logged and measured as "income_source.*", never with the name,
// the amount or an identifier (BR5.3, AC7.1.4, NFR14.3).
import { z } from "zod";
import {
  changeSourceFor,
  createSourceFor,
  deleteSourceFor,
  endSourceFor,
} from "@/app/_server/personal-income-use-cases";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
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
