"use client";

// R11, the share dialog of a card (intent 261206, U5: F4, F6; BR2.1 to BR2.5). For the owner:
// without a share, the people who divide a shared organizer with her, each with the organizer's
// name and [Convidar] (never an email, NFR2.36), or "Para compartilhar, divida um organizador com
// a pessoa primeiro."; with an invitation, "Convite enviado para [nome]" and [Cancelar convite];
// with an active share, "Compartilhado com [nome]" and [Parar de compartilhar], confirmed by a
// ConfirmDialog. A failure keeps the dialog open with its message; the focus goes back to whoever
// opened it (NFR8.4).
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import type { CardV1, EligibleGuestV1 } from "@/cards/contracts/cards-port.v1";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";

export type ShareAnswer<T> =
  { ok: true; value: T } | { ok: false; message: string; correlationId?: string };

export interface CardShareDialogProps {
  card: CardV1;
  loadGuests: (cardId: string) => Promise<ShareAnswer<EligibleGuestV1[]>>;
  invite: (cardId: string, guestPersonId: string) => Promise<ShareAnswer<unknown>>;
  cancel: (cardId: string) => Promise<ShareAnswer<unknown>>;
  end: (cardId: string) => Promise<ShareAnswer<unknown>>;
  /** After a change: the screen reads its cards again and shows `toast`. */
  onChanged: (toast: string) => void;
  onClose: () => void;
  returnFocus?: () => void;
}

export const SHARE_TEXTS = {
  noEligible: "Para compartilhar, divida um organizador com a pessoa primeiro.",
  loadFailed: "Não foi possível carregar. Tente de novo.",
  invited: "Convite enviado.",
  cancelled: "Convite cancelado.",
  ended: "Compartilhamento encerrado.",
} as const;

function messageOf(answer: { message: string; correlationId?: string }): string {
  return answer.correlationId
    ? `${answer.message} Código: ${answer.correlationId}`
    : answer.message;
}

export function CardShareDialog(props: CardShareDialogProps) {
  const { card } = props;
  const [guests, setGuests] = useState<EligibleGuestV1[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const share = card.share && card.share.status !== "ended" ? card.share : null;
  const shared = share !== null;
  const { loadGuests } = props;
  const cardId = card.cardId;

  // The list is read when the dialog opens, only without a share.
  useEffect(() => {
    if (shared) return;
    let live = true;
    loadGuests(cardId)
      .then((answer) => {
        if (!live) return;
        if (answer.ok) setGuests(answer.value);
        else setError(messageOf(answer));
      })
      .catch(() => live && setError(SHARE_TEXTS.loadFailed));
    return () => {
      live = false;
    };
  }, [shared, loadGuests, cardId]);

  async function act(work: () => Promise<ShareAnswer<unknown>>, toast: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      const answer = await work();
      if (!answer.ok) {
        setError(messageOf(answer));
        return false;
      }
      props.onChanged(toast);
      props.onClose();
      return true;
    } catch {
      setError(SHARE_TEXTS.loadFailed);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* One modal at a time: while "Parar de compartilhar?" asks, this dialog steps aside, so
          its overlay never covers the confirmation; it comes back when the person cancels. */}
      <Dialog.Root open={!confirmEnd} onOpenChange={(open) => (open ? undefined : props.onClose())}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
          <Dialog.Content
            data-testid="card-share-dialog"
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              // Stepping aside for the confirmation keeps the focus there.
              if (confirmEnd) {
                event.preventDefault();
                return;
              }
              if (props.returnFocus) {
                event.preventDefault();
                props.returnFocus();
              }
            }}
            className="sheet-fit fixed inset-x-0 bottom-0 z-[70] mx-auto flex w-full max-w-[480px] flex-col gap-4 rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
          >
            <Dialog.Title className="text-lg leading-[26px] font-semibold">
              Compartilhar {card.name}
            </Dialog.Title>

            {share?.status === "invited" ? (
              <div className="flex flex-col gap-3">
                <p className="text-[15px]" data-testid="share-invited">
                  Convite enviado para {share.otherPersonLabel}
                </p>
                <Button
                  variant="outline"
                  data-testid="share-cancel-invite"
                  aria-disabled={busy}
                  onClick={() => void act(() => props.cancel(card.cardId), SHARE_TEXTS.cancelled)}
                >
                  Cancelar convite
                </Button>
              </div>
            ) : null}

            {share?.status === "active" ? (
              <div className="flex flex-col gap-3">
                <p className="text-[15px]" data-testid="share-active">
                  Compartilhado com {share.otherPersonLabel}
                </p>
                <Button
                  variant="outline"
                  data-testid="share-end"
                  onClick={() => setConfirmEnd(true)}
                >
                  Parar de compartilhar
                </Button>
              </div>
            ) : null}

            {share ? null : guests === null && !error ? (
              <p className="text-[15px] text-muted-foreground" data-testid="share-loading">
                Carregando…
              </p>
            ) : guests && guests.length === 0 ? (
              <p className="text-[15px] text-muted-foreground" data-testid="share-no-eligible">
                {SHARE_TEXTS.noEligible}
              </p>
            ) : guests ? (
              <ul className="flex flex-col" data-testid="share-guests">
                {guests.map((guest) => (
                  <li
                    key={guest.personId}
                    className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px]">{guest.displayName}</span>
                      <span className="block text-[13px] text-muted-foreground">
                        {guest.organizerName}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      aria-label={`Convidar ${guest.displayName}`}
                      aria-disabled={busy}
                      data-testid={`share-invite-${guest.displayName}`}
                      onClick={() =>
                        void act(
                          () => props.invite(card.cardId, guest.personId),
                          SHARE_TEXTS.invited,
                        )
                      }
                    >
                      Convidar
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="text-sm font-medium text-destructive"
                data-testid="share-error"
              >
                {error}
              </p>
            ) : null}

            <Button variant="ghost" data-testid="share-close" onClick={props.onClose}>
              Fechar
            </Button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ConfirmDialog
        open={confirmEnd}
        title="Parar de compartilhar?"
        impact={`${share?.otherPersonLabel ?? "A pessoa"} deixa de usar o cartão. As compras já lançadas continuam na fatura.`}
        confirmLabel="Parar de compartilhar"
        testId="share-end-confirm"
        onConfirm={async () => {
          const done = await act(() => props.end(card.cardId), SHARE_TEXTS.ended);
          return done ? null : SHARE_TEXTS.loadFailed;
        }}
        onClose={() => setConfirmEnd(false)}
      />
    </>
  );
}
