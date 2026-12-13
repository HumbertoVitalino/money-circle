// Intent 261211 (FR2.5, NFR4): the screenshots of the landing page, imported statically so the app
// serves them itself (next/image, same origin). They are taken by `npm run shots:landing`
// (e2e/screenshots/landing-screens.spec.ts) from the local app with a fictitious couple.
import type { StaticImageData } from "next/image";
import type { LandingScreenId } from "./landing-content";
import divisao from "./screens/divisao.png";
import fatura from "./screens/fatura.png";
import painel from "./screens/painel.png";
import registroRapido from "./screens/registro-rapido.png";

export const LANDING_SCREEN_IMAGES: Record<LandingScreenId, StaticImageData> = {
  painel,
  "registro-rapido": registroRapido,
  divisao,
  fatura,
};
