import { ScreenLoading } from "../../ScreenLoading";

/**
 * While the categories load: blocks shaped like the list (F1). The way back carries the name of the
 * organizer, not known yet: its place is kept, so the title does not move.
 */
export default function CategoriesLoading() {
  return (
    <ScreenLoading
      title="Categorias"
      rows={5}
      back={<div aria-hidden="true" className="mt-3 h-11" />}
    />
  );
}
