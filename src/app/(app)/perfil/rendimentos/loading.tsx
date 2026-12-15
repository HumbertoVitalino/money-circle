import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

/** While Perfil > Rendimentos loads: blocks shaped like the list of sources (R3). */
export default function IncomeSourcesLoading() {
  return (
    <div className="pt-6">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}
