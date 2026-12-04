import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadCurrentMembers, loadSwitcher } from "@/app/_server/organizer-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  cancelInvitationAction,
  createOrganizerAction,
  deleteOrganizerAction,
  inviteAction,
  leaveOrganizerAction,
  removeMemberAction,
  resendInvitationAction,
  switchOrganizerAction,
} from "../organizer-actions";
import { switcherBalancesAction } from "../overview-actions";
import { SwitchArea } from "../SwitchArea";
import { MembersScreen } from "./MembersScreen";

export const metadata: Metadata = { title: "Membros · Orçabeto" };
export const dynamic = "force-dynamic";

/** T12: the members of the current organizer. Only in shared organizers (F3). */
export default async function MembersPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const [members, switcher] = [
    await orSessionEnded(loadCurrentMembers(identity)),
    await orSessionEnded(loadSwitcher(identity)),
  ];
  // Pessoal has no Members tab; a membership that ended meanwhile goes back home too.
  if (!members.ok) redirect("/inicio");
  const view = members.value;

  return (
    <MembersScreen
      key={view.organizerId}
      view={view}
      switcher={
        <SwitchArea
          organizers={switcher.ok ? switcher.value : []}
          currentId={view.organizerId}
          switchAction={switchOrganizerAction}
          createAction={createOrganizerAction}
          balancesAction={switcherBalancesAction}
        />
      }
      inviteAction={inviteAction}
      resendAction={resendInvitationAction}
      cancelAction={cancelInvitationAction}
      removeAction={removeMemberAction}
      leaveAction={leaveOrganizerAction}
      deleteAction={deleteOrganizerAction}
    />
  );
}
