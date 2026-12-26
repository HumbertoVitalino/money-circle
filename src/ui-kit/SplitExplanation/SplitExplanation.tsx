// SplitExplanation (intent 261220; FR1.4, FR6.3): how a bill is divided, in one sentence and one
// example in numbers. The guided steps, the confirmation of who accepted an invitation and the
// Divisão that is still waiting all show this same block.
import { cn } from "@/lib/utils";
import { formatBRL } from "@/shared-kernel/format-brl";
import { SPLIT_RULE_TEXT, splitExample } from "./split-example";

export function SplitExplanation({ className }: { className?: string }) {
  const { totalCents, people } = splitExample();
  return (
    <div data-testid="split-explanation" className={cn("flex flex-col gap-2", className)}>
      <p className="type-body">{SPLIT_RULE_TEXT}</p>
      <p className="type-caption text-muted-foreground">
        Por exemplo, numa conta de {formatBRL(totalCents)}:
      </p>
      <ul className="flex flex-col gap-1 type-caption text-muted-foreground">
        {people.map((person) => (
          <li key={person.incomeCents} data-testid="split-example-person">
            quem recebe {formatBRL(person.incomeCents)} paga{" "}
            <strong className="text-foreground">{formatBRL(person.shareCents)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
