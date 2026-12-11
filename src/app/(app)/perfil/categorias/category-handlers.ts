// OrganizeArea, server side: create, rename, archive and restore a category. Each one checks
// the origin and the session, validates the input at the boundary and is logged and measured
// as "category.*", never with the name (NFR1.7, NFR7.6, NFR13.7, NFR14.3).
import { z } from "zod";
import {
  archiveCategoryFor,
  createCategoryFor,
  renameCategoryFor,
  restoreCategoryFor,
} from "@/app/_server/category-use-cases";
import type { CategoryItem } from "@/categories/application/manage-categories";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  type ActionFailureKind,
  type ActionResult,
  type AppDeps,
  guarded,
} from "../../app-handlers";
import { categoryMessage } from "../../messages";

// Bounds what reaches the domain, which checks the 40 characters of a name (BR6.1).
const name = z.string().max(1_000);
const target = z.object({ organizerId: z.uuid(), categoryId: z.uuid() });
// Intent 261206, U1 (BR4.1): only expense categories; "income" is refused at the boundary.
const createInput = z.object({
  organizerId: z.uuid(),
  kind: z.literal("expense"),
  name,
});
const renameInput = target.extend({ name });

function fromResult<T>(result: Result<T>): ActionResult<T> {
  if (result.ok) return { ok: true, value: result.value };
  const { code, reason } = result.error;
  const kind: ActionFailureKind =
    code === "NOT_FOUND" ? "not_found" : code === "CONFLICT" ? "conflict" : "validation";
  return { ok: false, kind, reason, message: categoryMessage(reason) };
}

function handle<Input>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<CategoryItem>>,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<CategoryItem>> =>
    guarded(route, deps, async (identity: Identity) => {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          kind: "validation",
          reason: "input",
          message: categoryMessage("input"),
        };
      }
      return fromResult(await run(identity, parsed.data));
    });
}

export const handleCreateCategory = handle("category.create", createInput, createCategoryFor);
export const handleRenameCategory = handle("category.rename", renameInput, renameCategoryFor);
export const handleArchiveCategory = handle("category.archive", target, archiveCategoryFor);
export const handleRestoreCategory = handle("category.restore", target, restoreCategoryFor);
