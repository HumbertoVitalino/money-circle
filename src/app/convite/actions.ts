"use server";

// Server Action of the accept (F5). A thin wrapper over invite-handlers.ts with the request
// facts, the session cookies and the invitation cookie.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { type AcceptAnswer, handleAcceptInvitation } from "./invite-handlers";

export async function acceptInvitationAction(): Promise<AcceptAnswer> {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  const answer = await handleAcceptInvitation({ meta, jar, identity: await getIdentity(jar) });
  if (answer.outcome === "accepted") {
    revalidatePath("/inicio");
    revalidatePath("/painel");
  }
  return answer;
}
