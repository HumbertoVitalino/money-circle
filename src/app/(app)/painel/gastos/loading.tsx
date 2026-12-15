import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

/** While "Gastos do mês" loads (R6 "Carregando"): rows shaped like the list. */
export default function MonthExpensesLoading() {
  return (
    <div className="pt-6">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div className="pt-8">
        <LoadingRows rows={6} />
      </div>
    </div>
  );
}
