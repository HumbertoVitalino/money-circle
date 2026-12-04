// The pending-income band (T8, F4, BR20.10, AC5.2.2): "Ana ainda não informou a renda de
// dezembro", inside the organizer, for every member, on the `accent` color with the text that
// says it all (never only the color). Only inside the product: no notification outside it.
import Link from "next/link";

export function PendingIncomeBanner({ text, href }: { text: string | null; href?: string }) {
  if (!text) return null;
  return (
    <div
      role="status"
      data-testid="pending-income"
      className="mt-4 flex items-center justify-between gap-3 rounded-md bg-accent px-4 py-3 text-[15px] text-accent-foreground"
    >
      <p>{text}</p>
      {href ? (
        <Link
          href={href}
          data-testid="pending-income-link"
          className="shrink-0 text-sm font-medium underline-offset-2 hover:underline"
        >
          Ver divisão
        </Link>
      ) : null}
    </div>
  );
}
