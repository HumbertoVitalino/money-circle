import { ScreenLoading } from "../ScreenLoading";

/** While the home loads: the title, the card of the month and 3 rows shaped like the list (F5.2). */
export default function HomeLoading() {
  return <ScreenLoading title="Lançamentos" organizer card rows={3} />;
}
