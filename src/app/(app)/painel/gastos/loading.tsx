import { ScreenLoading } from "../../ScreenLoading";

/** While "Gastos do mês" loads (R6 "Carregando"): the filters and rows shaped like the list. */
export default function MonthExpensesLoading() {
  return <ScreenLoading title="Gastos do mês" filters rows={6} />;
}
