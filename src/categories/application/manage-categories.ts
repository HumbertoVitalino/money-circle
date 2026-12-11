// Categories application: list, create, rename, archive and restore (F1–F5). Every use case
// starts by requiring an active membership: a non-member gets NOT_FOUND and no data (BR8.1,
// NFR3.8). Owners and members have the same rights over categories (FR3.2).
import type { TransactionKind } from "@/categories/contracts/categories-port.v1";
import { validateCategoryName } from "@/categories/domain/category-name";
import { isFixedCategory } from "@/categories/domain/category-rules";
import type {
  CategoryRecord,
  CategoryRepository,
} from "@/categories/infrastructure/category-repository";
import type { OrganizersPortU1 } from "@/organizers/application/organizers-port";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, isUuid, notFound, ok, validation } from "@/shared-kernel/result";

/** A category as the management screen shows it. */
export interface CategoryItem {
  categoryId: string;
  name: string;
  kind: TransactionKind;
  archived: boolean;
  /** The default "Outras": it has no actions (BR6.8). */
  fixed: boolean;
}

export interface CategoryDeps {
  organizers: Pick<OrganizersPortU1, "requireActiveMembership">;
  categories: CategoryRepository;
}

function toItem(record: CategoryRecord): CategoryItem {
  return {
    categoryId: record.categoryId,
    name: record.name,
    kind: record.kind,
    archived: record.archivedAt !== null,
    fixed: isFixedCategory(record),
  };
}

const categoryNotFound = <T>() => notFound<T>("category.not_found");
const fixedCategory = <T>() => validation<T>("categoryId", "category.fixed");

/** BR6.2 and BR6.3: the refusal says when the category holding the name is archived. */
function duplicateName<T>(holder: CategoryRecord | null): Result<T> {
  return fail(
    "CONFLICT",
    holder && holder.archivedAt !== null ? "category.duplicateArchived" : "category.duplicate",
  );
}

/** The category of the organizer that a member may change: found and not the fixed one. */
async function changeable(
  organizerId: string,
  categoryId: string,
  categories: CategoryRepository,
): Promise<Result<CategoryRecord>> {
  if (!isUuid(categoryId)) return categoryNotFound();
  const record = await categories.findById(categoryId);
  if (!record || record.organizerId !== organizerId) return categoryNotFound();
  return isFixedCategory(record) ? fixedCategory() : ok(record);
}

/** F1: every category of the organizer, archived ones included, by kind in the default order. */
export async function listCategories(
  organizerId: string,
  deps: CategoryDeps,
): Promise<Result<CategoryItem[]>> {
  const membership = await deps.organizers.requireActiveMembership(organizerId);
  if (!membership.ok) return membership;
  return ok((await deps.categories.listAll(organizerId)).map(toItem));
}

/** F2: a new active category at the end of the order of its kind (BR6.1–BR6.4). */
export async function createCategory(
  input: { organizerId: string; kind: TransactionKind; name: string },
  deps: CategoryDeps,
): Promise<Result<CategoryItem>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  // BR4.1 (intent 261206, U1): only expense categories; an income one is refused.
  if ((input.kind as unknown) !== "expense") return validation("kind", "category.kindInvalid");
  const name = validateCategoryName(input.name);
  if (!name.ok) return name;

  const { categories } = deps;
  const findHolder = () => categories.findByName(input.organizerId, input.kind, name.value);
  const holder = await findHolder();
  if (holder) return duplicateName(holder);

  const created = await categories.insert({
    organizerId: input.organizerId,
    kind: input.kind,
    name: name.value,
  });
  // No row: another request took the name meanwhile; read it to choose the message.
  return created ? ok(toItem(created)) : duplicateName(await findHolder());
}

/** F3: changes only the name (BR6.1, BR6.2, BR6.5, BR6.8). */
export async function renameCategory(
  input: { organizerId: string; categoryId: string; name: string },
  deps: CategoryDeps,
): Promise<Result<CategoryItem>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const name = validateCategoryName(input.name);
  if (!name.ok) return name;
  const found = await changeable(input.organizerId, input.categoryId, deps.categories);
  if (!found.ok) return found;

  // The category itself does not count: changing only its spelling is accepted (BR6.2).
  const holder = await deps.categories.findByName(
    input.organizerId,
    found.value.kind,
    name.value,
    input.categoryId,
  );
  if (holder) return duplicateName(holder);

  const outcome = await deps.categories.rename(input.organizerId, input.categoryId, name.value);
  // Taken by a concurrent creation or rename (NFR9.9).
  if (outcome === "duplicate") return duplicateName(null);
  if (outcome === "refused") return categoryNotFound();
  return ok(toItem({ ...found.value, name: name.value }));
}

/** Repeating an archive or a restore succeeds without writing (BR6.6, BR6.7). */
async function setArchived(
  input: { organizerId: string; categoryId: string },
  archived: boolean,
  deps: CategoryDeps,
): Promise<Result<CategoryItem>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const found = await changeable(input.organizerId, input.categoryId, deps.categories);
  if (!found.ok) return found;
  if ((found.value.archivedAt !== null) !== archived) {
    const changed = archived
      ? await deps.categories.archive(input.organizerId, input.categoryId)
      : await deps.categories.restore(input.organizerId, input.categoryId);
    if (!changed) return categoryNotFound();
  }
  return ok({ ...toItem(found.value), archived });
}

/** F4: the category leaves the quick record and stays in past records. */
export function archiveCategory(
  input: { organizerId: string; categoryId: string },
  deps: CategoryDeps,
): Promise<Result<CategoryItem>> {
  return setArchived(input, true, deps);
}

/** F5: the category comes back to its former position. */
export function restoreCategory(
  input: { organizerId: string; categoryId: string },
  deps: CategoryDeps,
): Promise<Result<CategoryItem>> {
  return setArchived(input, false, deps);
}
