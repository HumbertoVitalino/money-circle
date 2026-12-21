// Organizers domain (intent 261220; FR3.2 to FR3.4): the link of an invitation and the text that
// goes with it when the inviter shares it from the phone. The link carries the code, which is a
// secret: it is built on the server, answered once to who invited, and never logged nor stored. The
// text names the email because only the account of that email can accept (FR3.4).
import { INVITATION_TTL_DAYS } from "./invitation";

/** FR4.1, FR4.6: what the product is, in one sentence, for who was invited and does not know it. */
export const PRODUCT_SENTENCE =
  "O Orçabeto é um app para cuidar do dinheiro em conjunto: cada pessoa registra os gastos e vê quanto cabe a ela.";

export function invitationLink(appOrigin: string, code: string): string {
  return `${appOrigin}/convite/${code}`;
}

/** FR3.3: who invited, to which organizer and with which email to enter; the link goes apart. */
export function invitationShareText(invitation: {
  inviterName: string;
  organizerName: string;
  email: string;
}): string {
  const { inviterName, organizerName, email } = invitation;
  const who = inviterName ? `${inviterName} convidou você` : "Você foi convidado";
  return (
    `${who} para o organizador ${organizerName} no Orçabeto, para cuidar dos gastos em conjunto. ` +
    `Entre com o email ${email}. O convite vale por ${INVITATION_TTL_DAYS} dias.`
  );
}
