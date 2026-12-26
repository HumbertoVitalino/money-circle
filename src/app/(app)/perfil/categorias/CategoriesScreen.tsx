"use client";

// Categories of the current organizer (T10, F1–F5): the "Despesas" section in the default order
// (since intent 261206, U1: BR4.1, an organizer has only expense categories; the income is the
// person's, in Perfil > Rendimentos), each category with its actions (none on the fixed "Outras"), the archived
// ones in a collapsed section with "Restaurar", and the name dialog. The screen updates with
// the answer of each action. Intent 261214, U4 (FR6.1, FR6.2): the list in a card, each category
// with its drawing in a sand square, as in the list of transactions, and "Nova categoria" the only
// apricot action. The list is never empty: "Outras" is fixed.
import { Collapsible, DropdownMenu } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CategoryItem } from "@/categories/application/manage-categories";
import type { TransactionKind } from "@/categories/contracts/categories-port.v1";
import { Button } from "@/ui-kit/Button/Button";
import { Icon } from "@/ui-kit/Icon/Icon";
import { Toast } from "@/ui-kit/Toast/Toast";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, CATEGORY_TOASTS } from "../../messages";
import { BackLink } from "../../PanelLink";
import { ScreenHeader } from "../../ScreenHeader";
import { CategoryDialog } from "./CategoryDialog";

type Answer = Promise<ActionResult<CategoryItem>>;
type Target = { organizerId: string; categoryId: string };

export interface CategoriesScreenProps {
  organizerId: string;
  organizerName: string;
  categories: CategoryItem[];
  createAction: (input: { organizerId: string; kind: TransactionKind; name: string }) => Answer;
  renameAction: (input: Target & { name: string }) => Answer;
  archiveAction: (input: Target) => Answer;
  restoreAction: (input: Target) => Answer;
}

const SECTIONS: readonly { kind: TransactionKind; title: string }[] = [
  { kind: "expense", title: "Despesas" },
];

type Editing = { type: "create" } | { type: "rename"; category: CategoryItem };

const ROW = "flex min-h-14 items-center gap-3 border-b border-border py-1 last:border-b-0";
const MENU_ITEM =
  "flex min-h-11 cursor-pointer items-center rounded-md px-3 text-base outline-none data-highlighted:bg-muted data-highlighted:text-foreground";

export function CategoriesScreen(props: CategoriesScreenProps) {
  const { organizerId, organizerName } = props;
  const [categories, setCategories] = useState(props.categories);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const focusNext = useRef<string | null>(null);
  const openerKey = useRef("new");
  const openingDialog = useRef(false);

  // The focusable elements carry data-focus-key, so the focus is never lost when a row moves
  // between the sections (NFR8.2).
  const focusKey = useCallback((key: string) => {
    const targets = mainRef.current?.querySelectorAll<HTMLElement>("[data-focus-key]") ?? [];
    [...targets].find((element) => element.dataset.focusKey === key)?.focus();
  }, []);

  useEffect(() => {
    if (!focusNext.current) return;
    focusKey(focusNext.current);
    focusNext.current = null;
  }, [categories, focusKey]);

  const replace = useCallback((changed: CategoryItem) => {
    setCategories((current) =>
      current.map((c) => (c.categoryId === changed.categoryId ? changed : c)),
    );
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  function openDialog(next: Editing, key: string) {
    openerKey.current = key;
    setError(null);
    setEditing(next);
  }

  async function setArchived(category: CategoryItem, archived: boolean) {
    if (busyId) return;
    setBusyId(category.categoryId);
    setError(null);
    try {
      const action = archived ? props.archiveAction : props.restoreAction;
      const result = await action({ organizerId, categoryId: category.categoryId });
      if (!result.ok) {
        setError(
          result.correlationId
            ? `${result.message} Código: ${result.correlationId}`
            : result.message,
        );
        return;
      }
      focusNext.current = archived ? `archived:${category.kind}` : `actions:${category.categoryId}`;
      replace(result.value);
      setToast(archived ? CATEGORY_TOASTS.archived : CATEGORY_TOASTS.restored);
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setBusyId(null);
    }
  }

  function renderActive(category: CategoryItem) {
    const id = `${category.kind}-${category.name}`;
    return (
      <li key={category.categoryId} className={ROW} data-testid={`category-row-${id}`}>
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-field bg-muted"
        >
          <CategoryIcon name={category.name} className="size-5" />
        </span>
        <span className="min-w-0 flex-1 type-body break-words">{category.name}</span>
        {category.fixed ? null : (
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger
              data-focus-key={`actions:${category.categoryId}`}
              aria-label={`Ações de ${category.name}`}
              aria-disabled={busyId === category.categoryId}
              data-testid={`category-actions-${id}`}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <Icon name="options" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                onCloseAutoFocus={(event) => {
                  // The dialog takes the focus; it comes back to this button when it closes.
                  if (openingDialog.current) event.preventDefault();
                  openingDialog.current = false;
                }}
                className="z-(--layer-bar) min-w-40 rounded-field border border-border bg-popover p-1 text-popover-foreground"
              >
                <DropdownMenu.Item
                  className={MENU_ITEM}
                  data-testid="category-menu-rename"
                  onSelect={() => {
                    openingDialog.current = true;
                    openDialog({ type: "rename", category }, `actions:${category.categoryId}`);
                  }}
                >
                  Renomear
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className={MENU_ITEM}
                  data-testid="category-menu-archive"
                  onSelect={() => void setArchived(category, true)}
                >
                  Arquivar
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </li>
    );
  }

  function renderArchived(kind: TransactionKind, archived: CategoryItem[]) {
    if (archived.length === 0) return null;
    return (
      <Collapsible.Root className="mt-2">
        <Collapsible.Trigger
          data-focus-key={`archived:${kind}`}
          data-testid={`categories-archived-${kind}`}
          className="group flex min-h-11 w-full items-center justify-between rounded-full px-4 type-label text-muted-foreground hover:bg-muted"
        >
          Arquivadas ({archived.length})
          <Icon
            name="expand"
            className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
          />
        </Collapsible.Trigger>
        <Collapsible.Content>
          <ul className="mt-2 rounded-card bg-card px-4">
            {archived.map((category) => (
              <li key={category.categoryId} className={ROW}>
                <span className="min-w-0 flex-1 type-body break-words text-muted-foreground">
                  {category.name}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Restaurar ${category.name}`}
                  aria-disabled={busyId === category.categoryId}
                  data-testid={`category-restore-${kind}-${category.name}`}
                  onClick={() => void setArchived(category, false)}
                >
                  Restaurar
                </Button>
              </li>
            ))}
          </ul>
        </Collapsible.Content>
      </Collapsible.Root>
    );
  }

  return (
    <>
      <BackLink
        href="/inicio"
        label={organizerName}
        ariaLabel={`Voltar para ${organizerName}`}
        testId="back-link"
      />
      <ScreenHeader title="Categorias" underBackLink />

      <main ref={mainRef} className="pt-6">
        {error ? (
          <p
            role="alert"
            data-testid="categories-error"
            className="mb-4 text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        {SECTIONS.map(({ kind, title }) => {
          const ofKind = categories.filter((c) => c.kind === kind);
          return (
            <section
              key={kind}
              aria-labelledby={`section-${kind}`}
              data-testid={`categories-section-${kind}`}
              className="mb-6"
            >
              <h2 id={`section-${kind}`} className="mb-2 type-section">
                {title}
              </h2>
              <ul className="rounded-card bg-card px-4">
                {ofKind.filter((c) => !c.archived).map(renderActive)}
              </ul>
              {renderArchived(
                kind,
                ofKind.filter((c) => c.archived),
              )}
            </section>
          );
        })}

        <Button
          data-focus-key="new"
          variant="accent"
          size="lg"
          block
          data-testid="new-category-button"
          onClick={() => openDialog({ type: "create" }, "new")}
        >
          <Icon name="plus" />
          Nova categoria
        </Button>
      </main>

      {editing ? (
        <CategoryDialog
          title={editing.type === "create" ? "Nova categoria" : "Renomear categoria"}
          initialName={editing.type === "rename" ? editing.category.name : undefined}
          save={({ name }) =>
            editing.type === "create"
              ? props.createAction({ organizerId, kind: "expense", name })
              : props.renameAction({
                  organizerId,
                  categoryId: editing.category.categoryId,
                  name,
                })
          }
          onSaved={(saved) => {
            if (editing.type === "create") {
              setCategories((current) => [...current, saved]);
              setToast(CATEGORY_TOASTS.created);
            } else {
              replace(saved);
              setToast(CATEGORY_TOASTS.renamed);
            }
          }}
          onClose={() => setEditing(null)}
          returnFocus={() => focusKey(openerKey.current)}
        />
      ) : null}
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
