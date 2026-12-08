// The month of the panel's address (intent 261206, U4; BR5.6): "?mes=YYYY-MM", never a future
// month; anything else is the current month.
import { isMonthRef } from "@/shared-kernel/month-ref";

/** "/painel" for the current month, "/painel?mes=YYYY-MM" for another one (BR5.6). */
export function panelHref(month: string, currentMonth: string, path = "/painel"): string {
  return month === currentMonth ? path : `${path}?mes=${month}`;
}

export function panelMonthOf(raw: unknown, current: string): string {
  return isMonthRef(raw) && raw <= current ? raw : current;
}
