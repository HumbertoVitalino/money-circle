import { describe, expect, it } from "vitest";
import { invitationLink, invitationShareText } from "./invitation-share";

// Intent 261220 (FR3.3): the text that goes with the shared link.
describe("invitationShareText", () => {
  it("says who invited, to which organizer, with which email to enter and until when", () => {
    expect(
      invitationShareText({
        inviterName: "Ana",
        organizerName: "Casa",
        email: "beto@exemplo.com",
      }),
    ).toBe(
      "Ana convidou você para o organizador Casa no Orçabeto, para cuidar dos gastos em conjunto. " +
        "Entre com o email beto@exemplo.com. O convite vale por 7 dias.",
    );
  });

  it("works without the inviter's name", () => {
    expect(
      invitationShareText({ inviterName: "", organizerName: "Casa", email: "beto@exemplo.com" }),
    ).toMatch(/^Você foi convidado para o organizador Casa/);
  });

  it("puts the code only in the link", () => {
    expect(invitationLink("https://app.local", "codigo")).toBe("https://app.local/convite/codigo");
  });
});
