import { LoadingRows } from "@/ui-kit/States/States";

/** While Perfil > Rendimentos loads: blocks shaped like the list of sources (R3). */
export default function IncomeSourcesLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-[46px] w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
