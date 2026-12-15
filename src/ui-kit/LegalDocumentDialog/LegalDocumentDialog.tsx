"use client";

// LegalDocumentDialog (F1, BR21.1; NFR8.7): the link of a legal text opens it over the current
// screen, so the form keeps what was typed. The dialog's title is the document's name, Esc or
// "Fechar" closes it, and the focus goes back to the link that opened it. The link keeps its
// address, so a new tab (Ctrl, Cmd or Shift click) opens the public page instead. Intent 261214,
// U3 (FR9.1): the corners of a card, the title in the hand-lettered font, and the motion and the
// layer of the sheets (`motion-sheet`, `--layer-sheet`).
import { Dialog } from "radix-ui";
import { useRef, useState } from "react";
import type { LegalBlock } from "@/account/legal/markdown";
import { Button } from "@/ui-kit/Button/Button";
import { LegalText } from "./LegalText";

export interface LegalDocumentDialogProps {
  /** The document's name, used as the link text and the dialog's title. */
  title: string;
  blocks: LegalBlock[];
  /** The public page of the same text, for reading outside the dialog. */
  href: string;
  testId: string;
}

export function LegalDocumentDialog({ title, blocks, href, testId }: LegalDocumentDialogProps) {
  const [open, setOpen] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);

  return (
    <>
      <a
        ref={linkRef}
        href={href}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          setOpen(true);
        }}
        className="font-semibold text-primary underline underline-offset-4"
        data-testid={`${testId}-link`}
      >
        {title}
      </a>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay
            data-testid={`${testId}-overlay`}
            className="motion-overlay fixed inset-0 z-[calc(var(--layer-sheet)_-_10)] bg-overlay"
          />
          <Dialog.Content
            data-testid={`${testId}-dialog`}
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              linkRef.current?.focus();
            }}
            className="motion-sheet fixed top-1/2 left-1/2 z-(--layer-sheet) flex max-h-[calc(100dvh-48px)] w-[calc(100%-32px)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-card bg-card text-card-foreground"
          >
            <Dialog.Title className="px-6 pt-6 type-section first-letter:uppercase">
              {title}
            </Dialog.Title>
            <div className="mt-2 overflow-y-auto px-6" tabIndex={0} aria-label={title}>
              <LegalText blocks={blocks} headingLevel={2} />
            </div>
            <div className="p-6">
              <Dialog.Close asChild>
                <Button variant="secondary" block data-testid={`${testId}-close`}>
                  Fechar
                </Button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
