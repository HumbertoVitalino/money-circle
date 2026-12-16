import { ScreenLoading } from "../ScreenLoading";

/** While the summary loads: the BalanceCard and 3 rows as muted blocks (T7, F2 "Carregando"). */
export default function SummaryLoading() {
  return <ScreenLoading title="Resumo" organizer card rows={3} testId="summary-loading" />;
}
