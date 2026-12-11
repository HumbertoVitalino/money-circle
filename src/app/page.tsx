import { redirect } from "next/navigation";

// Intent 261206, U4 (BR2.1, BR5.1): the root opens the panel, which sends to the welcome when it
// applies.
export default function RootPage() {
  redirect("/painel");
}
