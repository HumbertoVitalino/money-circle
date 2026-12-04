import { LoadingRows } from "@/ui-kit/States/States";

/** While the summary loads: the BalanceCard and 3 rows as muted blocks (T7, F2 "Carregando"). */
export default function SummaryLoading() {
  return (
    <div className="pt-6" data-testid="summary-loading">
      <div
        aria-hidden="true"
        className="h-[46px] w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div
        aria-hidden="true"
        className="mt-10 h-32 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
      />
      <div className="pt-6">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
