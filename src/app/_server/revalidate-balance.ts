// Intent 261206, U4 (NFR9.1): the screens that show the balance are rendered again after any action
// that changes an expense, an income, the starting wealth, a participation, a Divisão or "de quem
// é". The database already invalidated the stored summary in the same command (ADR-012); this only
// drops the rendered pages. A plain server module, so it is never exposed as a Server Action.
import { revalidatePath } from "next/cache";

export function revalidateBalance(): void {
  revalidatePath("/painel", "layout");
  revalidatePath("/pendencias");
}
