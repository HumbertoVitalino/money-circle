// Button of the Orçabeto design system: the shadcn variants with the brand colours, always a pill
// (intent 261214, FR1.4), and one rule, a single `accent` action per screen. `accent` is the
// apricot call to action (the floating "+" and "Registrar" of the quick record), with ink text in
// both themes. The neutral hovers use the sand or grey of `muted`, never the apricot. Intent 261214,
// U3 (design-system-mapping.md; FR9.1): `primary` is a 1.5 px outline in the colour of the text, so
// the apricot stays only in `accent`, and every button shrinks a little while pressed
// (`motion-press`, 120 ms; nothing with "reduzir movimento"). U4 (mockups.md "Entrar e criar
// conta"): `lg` is the 48 px action of the entry screens, and `link` is the text action in the dark
// apricot (`--accent-ink`), only over the background or a card, never over the sand.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "motion-press inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-[1.5px] border-foreground bg-transparent text-foreground hover:bg-muted",
        accent: "bg-accent text-accent-foreground hover:bg-accent/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "border border-input bg-transparent text-foreground hover:bg-muted",
        ghost: "bg-transparent text-foreground hover:bg-muted",
        destructive:
          "border border-destructive bg-transparent text-destructive hover:bg-destructive/10",
        link: "h-auto px-0 text-accent-ink underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3",
        lg: "h-12 px-6 text-base font-bold",
        icon: "size-10",
        fab: "size-14 shadow-card [&_svg]:size-6",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", size: "default", block: false },
  },
);

/** A link inside a sentence: the dark apricot and the underline, so it never depends on colour. */
export const INLINE_LINK = "font-bold text-accent-ink underline underline-offset-4";

/** A link that stands alone as a text action under the buttons, as tall as them. */
export const TEXT_ACTION = cn(buttonVariants({ variant: "link", size: "lg", block: true }));

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  block,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}
