import { LoadingRows } from "@/ui-kit/States/States";

/** While "Gastos do mês" loads (R6 "Carregando"): rows shaped like the list. */
export default function MonthExpensesLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-10 w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-8">
        <LoadingRows rows={6} />
      </div>
    </div>
  );
}
