import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

/** While the Divisão loads: the income card and 3 rows as muted blocks (T8, F2). */
export default function SplitLoading() {
  return (
    <div className="pt-6" data-testid="split-loading">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div
        aria-hidden="true"
        className="mt-10 h-28 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
      />
      <div className="pt-6">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
