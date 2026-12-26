// The answer of an income source action as the form of a source shows it: the message by its field,
// or at the foot (intent 261206, U1). Used by Perfil > Rendimentos and by the guided steps (261220).
import type {
  IncomeSourceField,
  IncomeSourceFormResult,
} from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";
import type { ActionResult } from "../../app-handlers";

const FIELD_OF_REASON: Record<string, IncomeSourceField> = {
  "incomeSource.name": "name",
  "incomeSource.amount": "amount",
  "incomeSource.startMonth": "month",
  "incomeSource.endMonth": "month",
};

export function incomeFormResult(result: ActionResult<unknown>): IncomeSourceFormResult {
  if (result.ok) return { ok: true };
  const field = result.reason ? FIELD_OF_REASON[result.reason] : undefined;
  return { ok: false, message: result.message, field, correlationId: result.correlationId };
}
