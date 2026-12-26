import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadCategories } from "@/app/_server/category-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  archiveCategoryAction,
  createCategoryAction,
  renameCategoryAction,
  restoreCategoryAction,
} from "./actions";
import { CategoriesScreen } from "./CategoriesScreen";

export const metadata: Metadata = { title: "Categorias · Orçabeto" };
export const dynamic = "force-dynamic";

/** T10: the categories of the current organizer. The address carries no identifier (NFR7.6). */
export default async function CategoriesPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const data = await orSessionEnded(loadCategories(identity));
  // No space yet: the home explains it and offers to try again (F2.5 of U1).
  if (!data.ok) redirect("/inicio");

  return (
    <CategoriesScreen
      organizerId={data.value.organizerId}
      organizerName={data.value.organizerName}
      categories={data.value.categories}
      createAction={createCategoryAction}
      renameAction={renameCategoryAction}
      archiveAction={archiveCategoryAction}
      restoreAction={restoreCategoryAction}
    />
  );
}
