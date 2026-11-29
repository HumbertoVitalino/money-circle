import { LoadingRows } from "@/ui-kit/States/States";

/** While the home loads: 3 rows shaped like the list (F5.2). */
export default function HomeLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-[46px] w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-10">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
