"use client";

// The name dialog of the categories screen (T10, F2, F3): a new category, or a new name for one.
// Since intent 261206 (U1: BR4.1, AC1.5.1) every category is an expense category, so there is no
// type to choose. Validation shows when leaving the field and is tied to it; a failure keeps
// what was typed (NFR9.7), and the button stays disabled while sending.
import { Dialog } from "radix-ui";
import { useState } from "react";
import type { CategoryItem } from "@/categories/application/manage-categories";
import { validateCategoryName } from "@/categories/domain/category-name";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, categoryMessage } from "../../messages";

export interface CategoryDialogProps {
  title: string;
  /** Present when renaming: the field starts with the current name. */
  initialName?: string;
  save: (input: { name: string }) => Promise<ActionResult<CategoryItem>>;
  onSaved: (category: CategoryItem) => void;
  onClose: () => void;
  /** Gives the focus back to the button that opened the dialog (NFR8.2). */
  returnFocus: () => void;
}

function problemOf(name: string): string | undefined {
  const result = validateCategoryName(name);
  return result.ok ? undefined : categoryMessage(result.error.reason);
}

export function CategoryDialog(props: CategoryDialogProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : props.onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          data-testid="category-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            props.returnFocus();
          }}
          className="sheet-fit fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <CategoryForm {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CategoryForm({ title, initialName = "", save, onSaved, onClose }: CategoryDialogProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    const problem = problemOf(name);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const result = await save({ name });
      if (result.ok) {
        onSaved(result.value);
        onClose();
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      // Network failure: the name stays, so the person only sends it again.
      setError(APP_MESSAGES.unexpected);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-6"
    >
      <Dialog.Title className="text-lg leading-[26px] font-semibold">{title}</Dialog.Title>

      <TextField
        label="Nome"
        value={name}
        error={error}
        autoComplete="off"
        data-testid="category-name-input"
        onChange={(event) => {
          setName(event.target.value);
          setError(undefined);
        }}
        onBlur={() => {
          const problem = problemOf(name);
          if (problem) setError(problem);
        }}
      />

      <div className="flex flex-col gap-2">
        <Button type="submit" block disabled={saving} data-testid="category-save">
          {saving ? "Salvando…" : "Salvar"}
        </Button>
        <Button variant="ghost" block onClick={onClose} data-testid="category-cancel">
          Cancelar
        </Button>
      </div>
    </form>
  );
}
