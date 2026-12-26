"use client";

// ConfirmDialog (interaction-spec.md): the confirmation of a destructive action, as an
// alertdialog. The title is its accessible name and the impact its description; the focus
// starts on "Cancelar", Esc cancels and the focus goes back to whoever opened it (NFR8.3).
// While sending, the action shows its loading label; a failure stays inside the dialog.
// Intent 261214, U3 (FR9.1): the corners of a card, the title in the hand-lettered font, and the
// motion and the layer of the sheets (`motion-sheet`, `--layer-sheet`): it rises in 240 ms and
// goes down in 180 ms, and nothing moves with "reduzir movimento".
import { AlertDialog } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/ui-kit/Button/Button";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  impact: string;
  confirmLabel: string;
  loadingLabel?: string;
  /** U4: "Continuar editando" in "Descartar alterações?" (T6). */
  cancelLabel?: string;
  /** U4: extra content between the impact and the buttons (the scope of a recurring, T6). */
  children?: ReactNode;
  /** Resolves with an error message to show, or null when done (the dialog then closes). */
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
  /** Gives the focus back to the element that opened the dialog. */
  returnFocus?: () => void;
  testId?: string;
  /** U7 (BR21.16): the action stays disabled until the confirmation is typed. */
  confirmDisabled?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  impact,
  confirmLabel,
  loadingLabel = "Enviando…",
  cancelLabel = "Cancelar",
  children,
  onConfirm,
  onClose,
  returnFocus,
  testId = "confirm-dialog",
  confirmDisabled = false,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped after each failure; the effect below moves the focus once the action is enabled again.
  const [failures, setFailures] = useState(0);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  async function confirm() {
    if (busy || confirmDisabled) return;
    setBusy(true);
    setError(null);
    let failed = false;
    try {
      const problem = await onConfirm();
      if (problem) {
        setError(problem);
        failed = true;
      } else onClose();
    } catch {
      setError("Algo deu errado. Tente de novo.");
      failed = true;
    } finally {
      setBusy(false);
      if (failed) setFailures((count) => count + 1);
    }
  }

  // U7 (F8.5): after a failure the focus goes to the action, to try again. It runs after the
  // render that clears busy, so the button is no longer disabled when it is focused.
  useEffect(() => {
    if (failures > 0) confirmRef.current?.focus();
  }, [failures]);

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) {
          setError(null);
          onClose();
        }
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay
          data-testid={`${testId}-overlay`}
          className="motion-overlay fixed inset-0 z-[calc(var(--layer-sheet)_-_10)] bg-overlay"
        />
        <AlertDialog.Content
          data-testid={testId}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocus) {
              event.preventDefault();
              returnFocus();
            }
          }}
          className="motion-sheet fixed top-1/2 left-1/2 z-(--layer-sheet) w-[calc(100%-48px)] max-w-[432px] -translate-x-1/2 -translate-y-1/2 rounded-card bg-card p-6 text-card-foreground"
        >
          <AlertDialog.Title className="type-section">{title}</AlertDialog.Title>
          <AlertDialog.Description
            className="mt-2 type-body text-muted-foreground"
            data-testid={`${testId}-impact`}
          >
            {impact}
          </AlertDialog.Description>
          {children}
          {error ? (
            <p
              role="alert"
              className="mt-4 text-sm font-medium text-destructive"
              data-testid={`${testId}-error`}
            >
              {error}
            </p>
          ) : null}
          {/* Phones stack the buttons with "Cancelar" on top; larger screens put them side by side. */}
          <div className="mt-6 flex flex-col gap-2 md:flex-row">
            <AlertDialog.Cancel asChild>
              <Button
                ref={cancelRef}
                variant="ghost"
                block
                disabled={busy}
                data-testid={`${testId}-cancel`}
              >
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button
              ref={confirmRef}
              variant="destructive"
              block
              disabled={busy || confirmDisabled}
              onClick={() => void confirm()}
              data-testid={`${testId}-confirm`}
            >
              {busy ? loadingLabel : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
