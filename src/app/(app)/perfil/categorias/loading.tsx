import { LoadingRows } from "@/ui-kit/States/States";

/** While the categories load: blocks shaped like the list (F1). */
export default function CategoriesLoading() {
  return (
    <div className="pt-6">
      <div
        aria-hidden="true"
        className="h-[46px] w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
      />
      <div className="pt-8">
        <LoadingRows rows={5} />
      </div>
    </div>
  );
}
