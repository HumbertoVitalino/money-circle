import { revalidatePath } from "next/cache";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  archiveBenefitAction,
  loadRechargesAction,
  loadUsageAction,
  rechargeAction,
} from "./actions";
import {
  handleArchiveBenefit,
  handleLoadRecharges,
  handleLoadUsage,
  handleRecharge,
} from "./benefits-handlers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/_server/request", () => ({ requestMeta: vi.fn(async () => ({})) }));
vi.mock("@/platform/auth/next-cookies", () => ({ nextCookieJar: vi.fn(async () => ({})) }));
vi.mock("@/platform/auth/identity", () => ({ getIdentity: vi.fn(async () => null) }));
vi.mock("./benefits-handlers", () => ({
  handleArchiveBenefit: vi.fn(),
  handleCreateBenefit: vi.fn(),
  handleDeleteRecharge: vi.fn(),
  handleLoadRecharges: vi.fn(),
  handleLoadUsage: vi.fn(),
  handleRecharge: vi.fn(),
  handleRenameBenefit: vi.fn(),
  handleRestoreBenefit: vi.fn(),
}));

// Intent 261206, U7 (NFR9.4): after a change, the panel and R14 are rendered again; a benefit never
// changes the person's balance (BR2.3), so the balance pages stay. A refusal or a read renders
// nothing again.
const BENEFIT = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const paths = () => vi.mocked(revalidatePath).mock.calls.map((call) => call[0]);

afterEach(() => vi.clearAllMocks());

describe("the Benefits actions revalidate what they change", () => {
  it("a recharge renders the panel and R14 again, never the balance pages", async () => {
    vi.mocked(handleRecharge).mockResolvedValue({ ok: true, value: { rechargeId: BENEFIT } });
    await rechargeAction({
      benefitId: BENEFIT,
      amount: "800,00",
      rechargedOn: "2026-12-10",
      idempotencyKey: "k",
    });
    expect(paths()).toEqual(["/painel", "/vr-va"]);
  });

  it("a refusal and the reads render nothing again", async () => {
    vi.mocked(handleArchiveBenefit).mockResolvedValue({
      ok: false,
      kind: "not_found",
      reason: "benefit.not_found",
      message: "Não encontrado.",
    });
    await archiveBenefitAction({ benefitId: BENEFIT });
    vi.mocked(handleLoadRecharges).mockResolvedValue({
      ok: true,
      value: { items: [], nextCursor: null },
    });
    await loadRechargesAction({ benefitId: BENEFIT });
    vi.mocked(handleLoadUsage).mockResolvedValue({
      ok: true,
      value: { benefitId: BENEFIT, month: "2026-12", lines: [], totalCents: 0, count: 0 },
    });
    await loadUsageAction({ benefitId: BENEFIT, month: "2026-12" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
