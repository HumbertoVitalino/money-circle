"use client";

// PolicyAcceptance (F1, F3; BR21.1, BR21.2; NFR8.7): the box "Li e aceito a política de
// privacidade e os termos de uso", with the two names as links that open the texts over the
// screen. The error is tied to the box by aria-describedby. Intent 261214, U4 (FR6.1): the sentence
// in `type-body` and the two links in the dark apricot, like every link inside a sentence.
import { useId } from "react";
import type { LegalBlock } from "@/account/legal/markdown";
import { LegalDocumentDialog } from "@/ui-kit/LegalDocumentDialog/LegalDocumentDialog";

export interface LegalDocumentView {
  title: string;
  href: string;
  blocks: LegalBlock[];
}

export interface PolicyAcceptanceProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  policy: LegalDocumentView;
  terms: LegalDocumentView;
  error?: string;
  name?: string;
  testId?: string;
}

export function PolicyAcceptance({
  checked,
  onChange,
  policy,
  terms,
  error,
  name = "accepted",
  testId = "policy-acceptance",
}: PolicyAcceptanceProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5" data-testid={testId}>
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          // The whole sentence, the documents' names included, is the box's accessible name.
          aria-label={`Li e aceito a ${policy.title.toLowerCase()} e os ${terms.title.toLowerCase()}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-0.5 size-5 shrink-0 accent-(--primary)"
          data-testid={`${testId}-box`}
        />
        <p className="type-body">
          <label htmlFor={id}>Li e aceito a </label>
          <LegalDocumentDialog
            title={policy.title.toLowerCase()}
            href={policy.href}
            blocks={policy.blocks}
            testId={`${testId}-policy`}
          />
          <label htmlFor={id}> e os </label>
          <LegalDocumentDialog
            title={terms.title.toLowerCase()}
            href={terms.href}
            blocks={terms.blocks}
            testId={`${testId}-terms`}
          />
        </p>
      </div>
      {error ? (
        <p id={errorId} className="type-label text-destructive" data-testid={`${testId}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
