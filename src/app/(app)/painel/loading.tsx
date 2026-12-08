import { PersonBalanceCard } from "@/ui-kit/PersonBalanceCard/PersonBalanceCard";
import { LoadingRows } from "@/ui-kit/States/States";

/** While the panel loads (R1 "Carregando"): skeletons shaped like its blocks. */
export default function PanelLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-10 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <PersonBalanceCard data={{ state: "loading" }} />
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
