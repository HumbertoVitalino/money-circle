import { permanentRedirect } from "next/navigation";

// Intent 261206, U5 (R10): the cards left Perfil for their own screen, /cartoes. The old address
// keeps working for links and bookmarks of the first delivery.
export default function OldCardsPage(): never {
  permanentRedirect("/cartoes");
}
