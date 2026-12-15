import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

/** While the home loads: 3 rows shaped like the list (F5.2). */
export default function HomeLoading() {
  return (
    <div className="pt-6">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div className="pt-10">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
