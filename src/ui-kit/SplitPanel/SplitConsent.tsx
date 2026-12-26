"use client";

// SplitConsent (R8 of intent 261206 U1; F6, F8; BR3.1, BR3.2, AC1.2.5): the member's own part of
// the Divisão. Without the consent it shows the new consent text, exactly as BR3.1 writes it, and
// "Aceitar"; with it, the choice of who sees the value ("Só a proporção" or "O valor") as native
// radio buttons, with the warning of exactly 2 members read with them. Without a source in force
// in the month it says so, with the way to Perfil > Rendimentos (F6). A failure stays here, as
// text, and nothing changes on the screen until the server answers. Intent 261214, U4 (FR6.2):
// "Aceitar" is the main action of the Divisão while the consent is missing, in apricot. Intent 261220
// (FR6.2): without an income there is a button for it, which takes the apricot when it is all that is
// missing from her, so the screen never has two highlights.
import Link from "next/link";
import { useId, useState } from "react";
import {
  consentText,
  DEDUCTION_WARNING,
  type IncomeVisibility,
} from "@/income-split/domain/income";
import { Button, buttonVariants } from "@/ui-kit/Button/Button";

export interface SplitConsentProps {
  organizerName: string;
  hasConsent: boolean;
  visibility: IncomeVisibility;
  deductionWarning: boolean;
  /** "Você ainda não tem renda no perfil para dezembro", or null. */
  noIncomeText: string | null;
  /** Intent 261220 (FR6.2): the Divisão of the month still waits for someone. */
  waiting?: boolean;
  /** Resolves with a message to show, or null when done. */
  onAccept: () => Promise<string | null>;
  onChooseVisibility: (visibility: IncomeVisibility) => Promise<string | null>;
}

const VISIBILITY_OPTIONS: readonly { value: IncomeVisibility; label: string }[] = [
  { value: "proportion", label: "Só a proporção" },
  { value: "amount", label: "O valor" },
];

export const INCOME_PATH = "/perfil/rendimentos";

export function SplitConsent(props: SplitConsentProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const warningId = useId();

  async function run(work: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setError(await work());
    } catch {
      setError("Algo deu errado. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      data-testid="split-consent"
      className="mt-4 rounded-card bg-card p-4"
    >
      <h2 id={titleId} className="type-section">
        Sua renda nesta Divisão
      </h2>

      {props.noIncomeText ? (
        <div className="flex flex-col gap-3 pt-2">
          <p className="type-body" data-testid="split-no-income">
            {props.noIncomeText}.
          </p>
          <Link
            href={INCOME_PATH}
            data-testid="split-income-link"
            className={buttonVariants({
              variant: props.waiting && props.hasConsent ? "accent" : "outline",
              size: "lg",
              block: true,
            })}
          >
            Informar minha renda
          </Link>
        </div>
      ) : null}

      {props.hasConsent ? (
        <fieldset
          className="mt-3"
          aria-describedby={props.deductionWarning ? warningId : undefined}
        >
          <legend className="type-label">Quem vê o valor da sua renda</legend>
          <div className="flex flex-col gap-1 pt-2">
            {VISIBILITY_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex min-h-11 cursor-pointer items-center gap-3 type-body"
              >
                <input
                  type="radio"
                  name="split-visibility"
                  value={option.value}
                  checked={props.visibility === option.value}
                  disabled={busy}
                  data-testid={`split-visibility-${option.value}`}
                  onChange={() => void run(() => props.onChooseVisibility(option.value))}
                  className="size-4 accent-primary"
                />
                {option.label}
              </label>
            ))}
          </div>
          {props.deductionWarning ? (
            <p
              id={warningId}
              className="pt-2 type-caption text-muted-foreground"
              data-testid="split-deduction-warning"
            >
              {DEDUCTION_WARNING}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-3 pt-2">
          <p className="type-body" data-testid="split-consent-text">
            {consentText(props.organizerName)}
          </p>
          <Button
            variant="accent"
            block
            disabled={busy}
            data-testid="split-consent-accept"
            onClick={() => void run(props.onAccept)}
          >
            {busy ? "Salvando…" : "Aceitar"}
          </Button>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="pt-3 text-sm font-medium text-destructive"
          data-testid="split-consent-error"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
