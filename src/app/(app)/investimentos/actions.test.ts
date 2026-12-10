import { revalidatePath } from "next/cache";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  archiveBoxAction,
  deleteMovementAction,
  investAction,
  loadMovementsAction,
  updateBoxValueAction,
} from "./actions";
import {
  handleArchiveBox,
  handleDeleteMovement,
  handleInvest,
  handleLoadMovements,
  handleUpdateBoxValue,
} from "./savings-handlers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/_server/request", () => ({ requestMeta: vi.fn(async () => ({})) }));
vi.mock("@/platform/auth/next-cookies", () => ({ nextCookieJar: vi.fn(async () => ({})) }));
vi.mock("@/platform/auth/identity", () => ({ getIdentity: vi.fn(async () => null) }));
vi.mock("./savings-handlers", () => ({
  handleArchiveBox: vi.fn(),
  handleCreateBox: vi.fn(),
  handleDeleteMovement: vi.fn(),
  handleInvest: vi.fn(),
  handleLoadMovements: vi.fn(),
  handleRedeem: vi.fn(),
  handleRenameBox: vi.fn(),
  handleRestoreBox: vi.fn(),
  handleUpdateBoxValue: vi.fn(),
}));

// Intent 261206, U6 (NFR9.3, BR2.2): after a change, the panel and R13 are rendered again; after a
// movement, the pages of the balance too. A refusal or a read renders nothing again.
const BOX = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const MOVEMENT = "3c4d5e6f-7081-4b9c-8d1e-2f3a4b5c6d7e";
const paths = () => vi.mocked(revalidatePath).mock.calls.map((call) => call[0]);

afterEach(() => vi.clearAllMocks());

describe("the Savings actions revalidate what they change", () => {
  it("a new value renders the panel and R13 again, never the balance pages", async () => {
    vi.mocked(handleUpdateBoxValue).mockResolvedValue({ ok: true, value: undefined });
    await updateBoxValueAction({ boxId: BOX, value: "10,00" });
    expect(paths()).toEqual(["/painel", "/investimentos"]);
  });

  it("an investment or a deleted movement also renders the balance pages (BR2.2)", async () => {
    vi.mocked(handleInvest).mockResolvedValue({ ok: true, value: undefined });
    await investAction({
      boxId: BOX,
      amount: "1,00",
      occurredOn: "2026-12-10",
      idempotencyKey: "k",
    });
    expect(paths()).toEqual(expect.arrayContaining(["/painel", "/investimentos", "/pendencias"]));
    vi.clearAllMocks();
    vi.mocked(handleDeleteMovement).mockResolvedValue({ ok: true, value: undefined });
    await deleteMovementAction({ boxId: BOX, movementId: MOVEMENT });
    expect(paths()).toContain("/pendencias");
  });

  it("a refusal and a read of the history render nothing again", async () => {
    vi.mocked(handleArchiveBox).mockResolvedValue({
      ok: false,
      kind: "conflict",
      reason: "box.notEmpty",
      message: "Resgate tudo para arquivar.",
    });
    await archiveBoxAction({ boxId: BOX });
    vi.mocked(handleLoadMovements).mockResolvedValue({
      ok: true,
      value: { items: [], nextCursor: null },
    });
    await loadMovementsAction({ boxId: BOX });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
