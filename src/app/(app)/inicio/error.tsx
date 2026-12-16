"use client";

// BR4.9, FR10.3: a failure to load shows the error in place of the list, with "Tentar de novo".
import { ScreenError } from "../ScreenError";

export default function HomeError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenError title="Lançamentos" error={error} retry={retry} />;
}
