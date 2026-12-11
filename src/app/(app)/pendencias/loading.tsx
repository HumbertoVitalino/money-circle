import { LoadingRows } from "@/ui-kit/States/States";

/** While the Pendências load (R7 "Carregando"). */
export default function PendingLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-10 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
