"use client";

// OrganizerSwitcher (interaction-spec.md, BR9.2, BR9.3, F1, F2): the current organizer's name at
// the top; it opens the list of the person's organizers, Pessoal first, with the current one
// marked, and "Criar organizador". The list is a listbox: arrows move, Enter chooses, Esc
// closes and the focus goes back to the switcher (NFR8.3). It scrolls with many organizers and
// cuts none (NFR10.8). U5 (contract 8, F4): the optional balance slot. The list opens without
// waiting for it; each organizer shows its value of the month once it arrives; a failing slot
// leaves the list as it is, without values (NFR1.19, NFR9.23). Intent 261206, U4 (BR7.3): the
// slot answers each organizer's expenses of the month (MonthlyOverviewPortV2), shown as
// "− R$ …" and read as "saídas do mês", never "entradas menos gastos". Intent 261214, U4 (FR6.1,
// FR6.5; mockups.md "Lançamentos"): the switcher is a pill under the title of the screen, with the
// brand's own icons, and "Criar organizador" is the common Sheet; the list says, without the
// kitten, that there is no shared organizer yet (FR3.3: it shows amounts).
import { Popover } from "radix-ui";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { validateOrganizerName } from "@/organizers/domain/organizer-name";
import { formatSignedBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import type { OrganizerSwitcherBalanceSlotV1 } from "@/ui-kit/contracts/extension-points.v1";
import { Icon } from "@/ui-kit/Icon/Icon";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { TextField } from "@/ui-kit/TextField/TextField";

export interface SwitcherOrganizer {
  organizerId: string;
  name: string;
  kind: "personal" | "shared";
}

export type SwitcherAnswer = { ok: true } | { ok: false; message: string };

export interface OrganizerSwitcherProps {
  organizers: SwitcherOrganizer[];
  currentId: string;
  onSwitch: (organizerId: string) => Promise<SwitcherAnswer>;
  onCreate: (name: string) => Promise<SwitcherAnswer>;
  /** Called after a successful switch or creation (the page reads the new organizer). */
  onChanged: () => void;
  /** Intent 261220 (FR2.3): after a creation, in place of `onChanged`: it offers to invite. */
  onCreated?: () => void;
  /** U5: the value of the month of each organizer (contract 8); its expenses since U4. */
  balanceSlot?: OrganizerSwitcherBalanceSlotV1;
}

/** U5: asks the slot once each time the list opens; a failure only means no balances. */
function useBalances(
  open: boolean,
  organizerIds: string[],
  slot: OrganizerSwitcherBalanceSlotV1 | undefined,
): ReadonlyMap<string, number> | null {
  const [balances, setBalances] = useState<ReadonlyMap<string, number> | null>(null);
  const key = organizerIds.join(",");
  useEffect(() => {
    if (!open || !slot) return;
    let active = true;
    slot
      .getBalances(key.split(","))
      .then((found) => {
        if (active) setBalances(found);
      })
      .catch(() => {
        if (active) setBalances(null);
      });
    return () => {
      active = false;
    };
  }, [open, slot, key]);
  return balances;
}

const NAME_MESSAGES: Record<string, string> = {
  "organizer.nameRequired": "Dê um nome ao organizador",
  "organizer.nameTooLong": "Use até 60 caracteres",
};
const FAILED = "Algo deu errado. Tente de novo.";

function nameProblem(name: string): string | undefined {
  const result = validateOrganizerName(name);
  return result.ok ? undefined : NAME_MESSAGES[result.error.reason];
}

export function OrganizerSwitcher({
  organizers,
  currentId,
  onSwitch,
  onCreate,
  onChanged,
  onCreated,
  balanceSlot,
}: OrganizerSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Set when the list closes to open "Criar organizador": the dialog owns the focus then.
  const openingDialog = useRef(false);
  const current = organizers.find((o) => o.organizerId === currentId);
  const hasShared = organizers.some((o) => o.kind === "shared");
  const balances = useBalances(
    open,
    organizers.map((o) => o.organizerId),
    balanceSlot,
  );

  const options = () => [
    ...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []),
  ];

  function move(event: KeyboardEvent<HTMLUListElement>) {
    const items = options();
    const index = items.findIndex((item) => item === document.activeElement);
    const next =
      event.key === "ArrowDown"
        ? Math.min(index + 1, items.length - 1)
        : event.key === "ArrowUp"
          ? Math.max(index - 1, 0)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  }

  async function choose(organizerId: string) {
    if (busy) return;
    if (organizerId === currentId) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const answer = await onSwitch(organizerId);
      if (answer.ok) {
        setOpen(false);
        onChanged();
      } else {
        setError(answer.message);
      }
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div className="min-w-0">
          <Popover.Trigger asChild>
            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="listbox"
              aria-label={`Organizador atual: ${current?.name ?? ""}`}
              data-testid="organizer-switcher"
              className="motion-press inline-flex h-11 max-w-full items-center gap-1.5 rounded-full bg-muted pr-3 pl-4 text-left type-label text-foreground outline-none hover:bg-secondary/80 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="truncate" data-testid="organizer-name">
                {current?.name ?? ""}
              </span>
              <Icon name="expand" className="size-4 text-muted-foreground" />
            </button>
          </Popover.Trigger>
        </div>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={8}
            data-testid="organizer-switcher-panel"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              const items = options();
              (
                items.find((item) => item.getAttribute("aria-selected") === "true") ?? items[0]
              )?.focus();
            }}
            onCloseAutoFocus={(event) => {
              // Returning the focus to the trigger while the dialog opens would pull it out of
              // the name field and drop the first keys typed there.
              if (openingDialog.current) {
                openingDialog.current = false;
                event.preventDefault();
              }
            }}
            // Above the (+) of Lançamentos, which a long list reaches on a short screen.
            className="z-[calc(var(--layer-fab)+1)] w-[min(432px,calc(100vw-48px))] rounded-card border border-border bg-popover p-2 text-popover-foreground"
          >
            <ul
              ref={listRef}
              role="listbox"
              aria-label="Organizadores"
              onKeyDown={move}
              className="max-h-[60dvh] overflow-y-auto"
              data-testid="organizer-list"
            >
              {organizers.map((organizer) => {
                const selected = organizer.organizerId === currentId;
                const balance = balances?.get(organizer.organizerId);
                return (
                  <li
                    key={organizer.organizerId}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={busy || undefined}
                    tabIndex={-1}
                    data-testid={`organizer-option-${organizer.name}`}
                    onClick={() => void choose(organizer.organizerId)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void choose(organizer.organizerId);
                      }
                    }}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-3 type-body outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 truncate">{organizer.name}</span>
                    {balance !== undefined ? (
                      <span
                        className="shrink-0 text-sm text-muted-foreground tabular-nums"
                        data-testid={`organizer-balance-${organizer.name}`}
                      >
                        <span className="sr-only">saídas do mês </span>
                        {formatSignedBRL(balance, "expense")}
                      </span>
                    ) : null}
                    {selected ? <Icon name="done" className="size-4" /> : null}
                  </li>
                );
              })}
            </ul>
            {!hasShared ? (
              <p
                className="px-3 py-2 text-sm text-muted-foreground"
                data-testid="organizer-switcher-empty"
              >
                Crie um organizador para organizar o dinheiro com outras pessoas.
              </p>
            ) : null}
            {error ? (
              <p
                role="alert"
                className="px-3 py-2 text-sm font-medium text-destructive"
                data-testid="organizer-switcher-error"
              >
                {error}
              </p>
            ) : null}
            <div className="mt-1 border-t border-border pt-2">
              <Button
                variant="ghost"
                block
                className="justify-start"
                data-testid="create-organizer"
                onClick={() => {
                  openingDialog.current = true;
                  setOpen(false);
                  setCreating(true);
                }}
              >
                <Icon name="plus" />
                Criar organizador
              </Button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {creating ? (
        <CreateOrganizerDialog
          onCreate={onCreate}
          onCreated={onCreated ?? onChanged}
          onClose={() => setCreating(false)}
          returnFocus={() => triggerRef.current?.focus()}
        />
      ) : null}
    </>
  );
}

function CreateOrganizerDialog({
  onCreate,
  onCreated,
  onClose,
  returnFocus,
}: {
  onCreate: (name: string) => Promise<SwitcherAnswer>;
  onCreated: () => void;
  onClose: () => void;
  returnFocus: () => void;
}) {
  const formId = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    const problem = nameProblem(name);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const answer = await onCreate(name);
      if (answer.ok) {
        onClose();
        onCreated();
        return;
      }
      setError(answer.message);
    } catch {
      // Network failure: the name stays, so the person only sends it again (NFR9.15).
      setError(FAILED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      title="Criar organizador"
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      stackLevel={0}
      returnFocus={returnFocus}
      testId="create-organizer-dialog"
      footer={
        <div className="flex flex-col gap-3">
          <Button
            type="submit"
            form={formId}
            variant="accent"
            block
            disabled={saving}
            data-testid="organizer-create-save"
          >
            {saving ? "Criando…" : "Criar"}
          </Button>
          <Button variant="ghost" block onClick={onClose} data-testid="organizer-create-cancel">
            Cancelar
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Nome"
          value={name}
          error={error}
          autoComplete="off"
          data-testid="organizer-name-input"
          onChange={(event) => {
            setName(event.target.value);
            setError(undefined);
          }}
          onBlur={() => {
            const problem = nameProblem(name);
            if (problem) setError(problem);
          }}
        />
      </form>
    </Sheet>
  );
}
