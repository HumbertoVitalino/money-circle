"use client";

// Categories of the current organizer (T10, F1–F5): the "Despesas" section in the default order
// (since intent 261206, U1: BR4.1, an organizer has only expense categories; the income is the
// person's, in Perfil > Rendimentos), each category with its actions (none on the fixed "Outras"), the archived
// ones in a collapsed section with "Restaurar", and the name dialog. The screen updates with
// the answer of each action.
import { ChevronDown, ChevronLeft, Ellipsis, Plus } from "lucide-react";
import Link from "next/link";
import { Collapsible, DropdownMenu } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CategoryItem } from "@/categories/application/manage-categories";
import type { TransactionKind } from "@/categories/contracts/categories-port.v1";
import { Button } from "@/ui-kit/Button/Button";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { Toast } from "@/ui-kit/Toast/Toast";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, CATEGORY_TOASTS } from "../../messages";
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

const ROW = "flex min-h-12 items-center gap-3 border-b border-border py-1 last:border-b-0";
const MENU_ITEM =
  "cursor-pointer rounded-sm px-3 py-2 text-sm outline-none data-highlighted:bg-muted data-highlighted:text-foreground";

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
        <CategoryIcon name={category.name} className="size-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-[15px] break-words">{category.name}</span>
        {category.fixed ? null : (
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger
              data-focus-key={`actions:${category.categoryId}`}
              aria-label={`Ações de ${category.name}`}
              aria-disabled={busyId === category.categoryId}
              data-testid={`category-actions-${id}`}
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <Ellipsis aria-hidden="true" className="size-5" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                onCloseAutoFocus={(event) => {
                  // The dialog takes the focus; it comes back to this button when it closes.
                  if (openingDialog.current) event.preventDefault();
                  openingDialog.current = false;
                }}
                className="z-30 min-w-40 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-card"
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
          className="group flex min-h-10 w-full items-center justify-between rounded-md px-1 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Arquivadas ({archived.length})
          <ChevronDown
            aria-hidden="true"
            className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
          />
        </Collapsible.Trigger>
        <Collapsible.Content>
          <ul className="rounded-lg bg-card px-4">
            {archived.map((category) => (
              <li key={category.categoryId} className={ROW}>
                <span className="min-w-0 flex-1 text-[15px] break-words text-muted-foreground">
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
      <header className="pt-6">
        <Link
          href="/inicio"
          aria-label={`Voltar para ${organizerName}`}
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {organizerName}
        </Link>
        <div className="flex items-center justify-between gap-4 pt-2">
          <h1 className="type-title">Categorias</h1>
          <ThemeToggle />
        </div>
      </header>

      <main ref={mainRef} className="pt-8">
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
              className="mb-8"
            >
              <h2 id={`section-${kind}`} className="mb-2 text-lg leading-[26px] font-semibold">
                {title}
              </h2>
              <ul className="rounded-lg bg-card px-4">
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
          block
          data-testid="new-category-button"
          onClick={() => openDialog({ type: "create" }, "new")}
        >
          <Plus aria-hidden="true" />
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
