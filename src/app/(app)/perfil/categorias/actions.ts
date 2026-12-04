"use server";

// Server Actions of the categories screen (T10). Thin wrappers over category-handlers.ts with
// the request facts and the validated identity of the session cookies. Identifiers travel in
// the body of the action, never in the address (NFR7.6).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import type { CategoryItem } from "@/categories/application/manage-categories";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../../app-handlers";
import {
  handleArchiveCategory,
  handleCreateCategory,
  handleRenameCategory,
  handleRestoreCategory,
} from "./category-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** The quick record of the home must not show the categories from before the change. */
function changed(result: ActionResult<CategoryItem>): ActionResult<CategoryItem> {
  if (result.ok) {
    revalidatePath("/inicio");
    revalidatePath("/perfil/categorias");
  }
  return result;
}

export async function createCategoryAction(input: {
  organizerId: string;
  kind: "expense" | "income";
  name: string;
}): Promise<ActionResult<CategoryItem>> {
  return changed(await handleCreateCategory(input, await deps()));
}

export async function renameCategoryAction(input: {
  organizerId: string;
  categoryId: string;
  name: string;
}): Promise<ActionResult<CategoryItem>> {
  return changed(await handleRenameCategory(input, await deps()));
}

export async function archiveCategoryAction(input: {
  organizerId: string;
  categoryId: string;
}): Promise<ActionResult<CategoryItem>> {
  return changed(await handleArchiveCategory(input, await deps()));
}

export async function restoreCategoryAction(input: {
  organizerId: string;
  categoryId: string;
}): Promise<ActionResult<CategoryItem>> {
  return changed(await handleRestoreCategory(input, await deps()));
}
