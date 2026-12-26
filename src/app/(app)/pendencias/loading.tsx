import { ScreenLoading } from "../ScreenLoading";

/** While the Pendências load (R7 "Carregando"). */
export default function PendingLoading() {
  return <ScreenLoading title="Pendências" rows={3} />;
}
