// The guided steps and the card "Primeiros passos", server side (intent 261220; FR1.2, FR5.4,
// FR5.6). Each one checks the origin and the session first (guarded), validates its input with a
// schema and is logged and measured with its own code, never with the choice. "Pular", "Fazer
// depois" and opening the Divisão of an organizer use the actions that already existed
// (balance-handlers.ts and organizer-handlers.ts).
import { z } from "zod";
import {
  chooseUsageFor,
  createFirstOrganizerFor,
  dismissFirstStepsFor,
  ONBOARDING_ROUTES,
} from "@/app/_server/onboarding-use-cases";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import type { PersonSession } from "@/platform/auth/identity";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { APP_MESSAGES } from "./messages";
import { createInput, organizerHandler } from "./organizer-handlers";

const usageInput = z.object({ mode: z.enum(["shared", "solo"]) });

/** FR1.2, FR5.6: the answer to "Como você vai usar?", which may change later. */
export function handleChooseUsage(raw: unknown, deps: AppDeps): Promise<ActionResult<void>> {
  return guarded(ONBOARDING_ROUTES.chooseUsage, deps, async (identity: PersonSession) => {
    const parsed = usageInput.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, kind: "validation", message: APP_MESSAGES.unexpected };
    }
    return fromResult(
      await chooseUsageFor(identity, parsed.data, { correlationId: deps.meta.correlationId }),
    );
  });
}

/** FR2.1, FR1.6: "Criar organizador" of the guided steps, which never creates a second one. */
export const handleCreateFirstOrganizer = organizerHandler<{ name: string }, OrganizerCreated>(
  "organizer.create",
  createInput,
  createFirstOrganizerFor,
);

/** FR5.4: "Dispensar" the card; repeating it changes nothing. */
export function handleDismissFirstSteps(deps: AppDeps): Promise<ActionResult<void>> {
  return guarded(ONBOARDING_ROUTES.dismiss, deps, async (identity: PersonSession) =>
    fromResult(await dismissFirstStepsFor(identity, { correlationId: deps.meta.correlationId })),
  );
}
