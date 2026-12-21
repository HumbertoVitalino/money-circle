import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deliverInvitationEmail,
  prepareInvitationFor,
  prepareResendFor,
  undeliveredInvitation,
} from "@/app/_server/organizer-use-cases";
import { invitationSent, type PreparedInvitation } from "@/organizers/application/invitations";
import { ok } from "@/shared-kernel/result";
import { handleInvite, handleResend } from "./organizer-handlers";

// Intent 261220 (FR3.2, FR3.5, FR3.6, NFR2): the link goes back only in the answer of a sending or
// a resending, also when the email breaks, and its code never reaches a log line nor a metric.
const recordMetric = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: recordMetric }));
vi.mock("@/app/_server/organizer-use-cases", async (original) => ({
  ...(await original<object>()),
  deliverInvitationEmail: vi.fn(),
  prepareInvitationFor: vi.fn(),
  prepareResendFor: vi.fn(),
  undeliveredInvitation: vi.fn(),
}));

const ORIGIN = "http://localhost:3000";
const CODE = "k".repeat(43);
const ORGANIZER_ID = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const PREPARED: PreparedInvitation = {
  invitationId: "1c2d3e4f-5061-4b7c-9d8e-0f1a2b3c4d5e",
  organizerId: ORGANIZER_ID,
  email: "beto@exemplo.com",
  code: CODE,
  inviterName: "Ana",
  organizerName: "Casa",
  resent: false,
};
const deps = {
  meta: {
    origin: ORIGIN,
    address: "address",
    correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
  },
  identity: {
    personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
    sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  },
};

let lines: string[] = [];

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    lines.push(String(chunk));
    return true;
  });
  vi.mocked(undeliveredInvitation).mockImplementation((p) => invitationSent(p, ORIGIN, false));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("the link in the answer (FR3.2, FR3.5, FR3.6)", () => {
  it("is answered by the sending and by the resending", async () => {
    vi.mocked(prepareInvitationFor).mockResolvedValue(ok(PREPARED));
    vi.mocked(prepareResendFor).mockResolvedValue(ok({ ...PREPARED, resent: true }));
    vi.mocked(deliverInvitationEmail).mockImplementation(async (p) =>
      invitationSent(p, ORIGIN, true),
    );
    const sent = await handleInvite({ organizerId: ORGANIZER_ID, email: PREPARED.email }, deps);
    const resent = await handleResend(
      { organizerId: ORGANIZER_ID, invitationId: PREPARED.invitationId },
      deps,
    );
    const shareUrl = `${ORIGIN}/convite/${CODE}`;
    expect(sent).toMatchObject({ ok: true, value: { emailSent: true, resent: false, shareUrl } });
    expect(resent).toMatchObject({ ok: true, value: { emailSent: true, resent: true, shareUrl } });
  });

  it("is still answered when the sending breaks, and is never logged nor measured", async () => {
    vi.mocked(prepareInvitationFor).mockResolvedValue(ok(PREPARED));
    vi.mocked(deliverInvitationEmail).mockRejectedValue(new Error("smtp down"));
    const answer = await handleInvite({ organizerId: ORGANIZER_ID, email: PREPARED.email }, deps);
    expect(answer).toMatchObject({
      ok: true,
      value: { emailSent: false, shareUrl: `${ORIGIN}/convite/${CODE}` },
    });
    await vi.waitFor(() => expect(recordMetric).toHaveBeenCalled());
    const written = lines.join("") + JSON.stringify(recordMetric.mock.calls);
    expect(written).toContain("invitation.create");
    for (const secret of [CODE, PREPARED.email, "/convite/"]) expect(written).not.toContain(secret);
  });
});
