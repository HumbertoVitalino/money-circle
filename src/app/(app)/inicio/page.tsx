import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { loadHomeFor } from "@/app/_server/overview-use-cases";
import { loadOrganizerTopFor } from "@/app/_server/personal-balance-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import {
  loadMoreTransactionsAction,
  recordTransactionAction,
  retryActivationAction,
} from "../actions";
import { recordOptionsAction, undoTransactionAction } from "../ledger-actions";
import { createOrganizerAction, switchOrganizerAction } from "../organizer-actions";
import { switcherBalancesAction } from "../overview-actions";
import { createCardAction } from "../perfil/cartoes/actions";
import { SwitchArea } from "../SwitchArea";
import { HomeScreen } from "./HomeScreen";
import { SpaceNotReady } from "./SpaceNotReady";

export const metadata: Metadata = { title: "Início · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * T3/T5, rendered on the server with the BalanceCard and the first page of the month (NFR1.1,
 * F5 of U1, F1 of U5), in one round trip (BR19.14). U5: the month of "?mes=YYYY-MM" (BR19.6).
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[]; aviso?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  const now = new Date();
  const [{ correlationId }, { mes, aviso }] = await Promise.all([requestMeta(), searchParams]);
  const home = await orSessionEnded(loadHomeFor(identity, { month: mes }, { now, correlationId }));
  if (!home.ok) return <SpaceNotReady retryAction={retryActivationAction} />;
  const { organizer } = home.value;
  // Intent 261206, U4 (F9): the top of the organizer, after the home's own transaction. A failing
  // top leaves only "Saídas do mês" of the home (BR7.2).
  const top = await loadOrganizerTopFor(identity, organizer, home.value.month, {
    correlationId,
  }).catch(() => null);

  return (
    <>
      {/* U7 (F4.4, BR21.11): after "Criar nova senha". A fixed value, never free text. */}
      {aviso === "senha-alterada" ? (
        <p
          role="status"
          className="mt-4 rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground"
          data-testid="password-changed"
        >
          {ACCOUNT_MESSAGES.passwordChanged}
        </p>
      ) : null}
      <HomeScreen
        // A new organizer or another month starts a new list (BR9.3, BR19.6).
        key={`${organizer.organizerId}:${home.value.month}`}
        data={home.value}
        top={top?.ok ? top.value : null}
        today={civilDateInSaoPaulo(now)}
        switcher={
          <SwitchArea
            organizers={home.value.organizers ?? [organizer]}
            currentId={organizer.organizerId}
            switchAction={switchOrganizerAction}
            createAction={createOrganizerAction}
            balancesAction={switcherBalancesAction}
          />
        }
        recordAction={recordTransactionAction}
        loadMoreAction={loadMoreTransactionsAction}
        undoAction={undoTransactionAction}
        recordOptionsAction={recordOptionsAction}
        createCardAction={createCardAction}
      />
    </>
  );
}
