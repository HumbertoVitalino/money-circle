import { ScreenLoading } from "../ScreenLoading";

/** While the Divisão loads: the income card and 3 rows as muted blocks (T8, F2). */
export default function SplitLoading() {
  return <ScreenLoading title="Divisão" organizer card rows={3} testId="split-loading" />;
}
