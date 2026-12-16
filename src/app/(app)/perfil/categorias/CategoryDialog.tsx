"use client";

// The name dialog of the categories screen (T10, F2, F3): a new category, or a new name for one.
// Since intent 261206 (U1: BR4.1, AC1.5.1) every category is an expense category, so there is no
// type to choose. Validation shows when leaving the field and is tied to it; a failure keeps
// what was typed (NFR9.7), and the button stays disabled while sending. Intent 261214, U4
// (FR6.5): it is the common Sheet (`stackLevel` 0, the layer it had before), with "Salvar" at its
// foot.
import { useId, useState } from "react";
import type { CategoryItem } from "@/categories/application/manage-categories";
import { validateCategoryName } from "@/categories/domain/category-name";
import { Button } from "@/ui-kit/Button/Button";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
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

export function CategoryDialog({
  title,
  initialName = "",
  save,
  onSaved,
  onClose,
  returnFocus,
}: CategoryDialogProps) {
  const formId = useId();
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
    <Sheet
      title={title}
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      stackLevel={0}
      returnFocus={returnFocus}
      testId="category-dialog"
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            form={formId}
            variant="accent"
            block
            disabled={saving}
            data-testid="category-save"
          >
            {saving ? "Salvando…" : "Salvar"}
          </Button>
          <Button variant="ghost" block onClick={onClose} data-testid="category-cancel">
            Cancelar
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex flex-col gap-6"
      >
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
      </form>
    </Sheet>
  );
}
