// The cards screen, server side (T9, F6): create, change, archive and restore a card. Each one
// checks the origin and the session, validates the input at the boundary and is logged and
// measured as "card.*", never with the card's name (NFR7.10, NFR13.11, NFR14.5).
import { z } from "zod";
import {
  archiveCardFor,
  createCardFor,
  restoreCardFor,
  updateCardFor,
} from "@/app/_server/ledger-use-cases";
import type { CardItem } from "@/account/application/manage-cards";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "../../app-handlers";
import { cardMessage } from "../../messages";

// Bounds what reaches the domain, which checks the 40 characters and the day (BR16.1).
const name = z.string().max(1_000);
const closingDay = z.number().int();
const createInput = z.object({ name, closingDay });
const target = z.object({ cardId: z.uuid() });
const updateInput = target.extend({ name, closingDay });

function handle<Input>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<CardItem>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<CardItem>> =>
    guarded(route, deps, async (identity: Identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, kind: "validation", reason: "input", message: cardMessage("input") };
      }
      const answer = fromResult(await run(identity, parsed.data));
      return answer.ok || !answer.reason
        ? answer
        : { ...answer, message: cardMessage(answer.reason) };
    });
}

export const handleCreateCard = handle("card.create", createInput, createCardFor);
/** A new name and closing day: logged as card.rename, the code of NFR13.11 for changing a card. */
export const handleUpdateCard = handle("card.rename", updateInput, updateCardFor);
export const handleArchiveCard = handle("card.archive", target, archiveCardFor);
export const handleRestoreCard = handle("card.restore", target, restoreCardFor);
