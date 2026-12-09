import { LoadingRows } from "@/ui-kit/States/States";

/** While R10 loads: the title and 3 rows as muted blocks. */
export default function CardsLoading() {
  return (
    <div className="pt-6" data-testid="cards-loading">
      <div
        aria-hidden="true"
        className="h-[46px] w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
