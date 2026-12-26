import { BackLink } from "../../PanelLink";
import { ScreenLoading } from "../../ScreenLoading";

/** While Perfil > Rendimentos loads: blocks shaped like the list of sources (R3). */
export default function IncomeSourcesLoading() {
  return (
    <ScreenLoading
      title="Rendimentos"
      back={<BackLink href="/perfil" label="Perfil" testId="back-link" />}
    />
  );
}
