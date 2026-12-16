// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickAdd, type QuickAddInput, type QuickAddResult } from "@/ui-kit/QuickAdd/QuickAdd";
import { optionLabel, PAID_WITH_LOCK, type PaidWithOption, PaidWithField } from "./PaidWithField";

// Intent 261206, U7 (F4, F5; BR2.1, BR2.2, BR2.4; NFR6.9): "Pago com", alone and in the quick
// record: the radiogroup and its names with the balance, the lock of "De quem é" announced in a
// live region, the card chip that goes away, and no "Pago com" in an installment purchase.
beforeEach(() => window.localStorage.clear());

const VR: PaidWithOption = { benefitId: "b-vr", kind: "vr", name: "VR", balanceCents: 32_000 };
const VA: PaidWithOption = { benefitId: "b-va", kind: "va", name: "VA", balanceCents: -5_000 };

function Field({ locks = false }: { locks?: boolean }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <PaidWithField options={[VR, VA]} value={value} onChange={setValue} locksOwnership={locks} />
  );
}

describe("PaidWithField", () => {
  it("is a radiogroup named Pago com, starting at Conta ou cartão, with each balance", () => {
    render(<Field />);
    expect(screen.getByRole("radiogroup", { name: "Pago com" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Conta ou cartão" })).toBeChecked();
    expect(screen.getByRole("radio", { name: /^VR, saldo R\$\s320,00$/ })).not.toBeChecked();
    expect(
      screen.getByRole("radio", { name: /^VA, saldo −R\$\s50,00 \(negativo\)$/ }),
    ).toBeVisible();
    expect(optionLabel({ benefitId: "x", kind: "vr", name: "VR antigo" })).toBe("VR antigo");
  });

  it("is chosen with the keyboard only (NFR6.9)", async () => {
    render(<Field />);
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "Conta ou cartão" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: /^VR, saldo R\$\s320,00$/ })).toBeChecked();
  });

  it("announces the lock in a shared organizer only, linked to the group (BR2.2)", async () => {
    const { unmount } = render(<Field locks />);
    const lock = screen.getByTestId("paid-with-lock");
    expect(lock).toHaveAttribute("aria-live", "polite");
    expect(lock).toBeEmptyDOMElement();
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    expect(lock).toHaveTextContent(PAID_WITH_LOCK);
    expect(screen.getByRole("radiogroup", { name: "Pago com" })).toHaveAttribute(
      "aria-describedby",
      lock.id,
    );
    unmount();
    render(<Field />);
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    expect(screen.getByTestId("paid-with-lock")).toBeEmptyDOMElement();
  });
});

describe("Pago com in the quick record (F4)", () => {
  const CASA = "00000000-0000-4000-8000-0000000000ca";
  const ANA = "00000000-0000-4000-8000-00000000a0a0";
  const RAFA = "00000000-0000-4000-8000-00000000a0a1";
  const CARD = { cardId: "00000000-0000-4000-8000-0000000000cc", name: "Nubank", closingDay: 5 };
  const CATEGORY = { categoryId: "00000000-0000-4000-8000-000000000001", name: "Mercado" };

  function quickAdd(overrides: Partial<React.ComponentProps<typeof QuickAdd<string>>> = {}) {
    const record = vi.fn<(input: QuickAddInput) => Promise<QuickAddResult<string>>>(async () => ({
      ok: true,
      value: "ok",
    }));
    render(
      <QuickAdd<string>
        open
        onOpenChange={vi.fn()}
        organizerId={CASA}
        organizerName="Casa"
        categories={[CATEGORY]}
        organizers={[
          { organizerId: "org", name: "Pessoal", kind: "personal", activeMemberCount: 1 },
          { organizerId: CASA, name: "Casa", kind: "shared", activeMemberCount: 2 },
        ]}
        people={{
          viewerMembershipId: ANA,
          activeMembers: [
            { membershipId: ANA, name: "Ana" },
            { membershipId: RAFA, name: "Rafa" },
          ],
        }}
        today="2026-12-11"
        cards={[CARD]}
        benefits={[VR]}
        record={record}
        onRecorded={vi.fn()}
        newKey={() => "11111111-2222-4333-8444-555555555555"}
        {...overrides}
      />,
    );
    return record;
  }

  it("in Casa, a benefit locks De quem é in Só minha, hides the card and sends both (BR2.1, BR2.2)", async () => {
    const record = quickAdd();
    await userEvent.type(screen.getByTestId("amount-input"), "9000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getByTestId("record-card")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    expect(screen.queryByTestId("record-card")).not.toBeInTheDocument();
    expect(screen.getByTestId("paid-with-lock")).toHaveTextContent(PAID_WITH_LOCK);
    expect(screen.getByLabelText("Só minha")).toBeChecked();
    expect(screen.getByLabelText("Só minha")).toBeDisabled();
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    const sent = record.mock.calls[0]![0];
    expect(sent).toMatchObject({
      paidWithBenefitId: "b-vr",
      ownership: { ownership: "author", ownerMembershipId: null },
    });
    expect(sent).not.toHaveProperty("cardId");
  });

  it("back to Conta ou cartão unlocks De quem é and sends no benefit (F5.2)", async () => {
    const record = quickAdd();
    await userEvent.type(screen.getByTestId("amount-input"), "9000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    await userEvent.click(screen.getByTestId("paid-with-account"));
    expect(screen.getByTestId("ownership-split")).toBeChecked();
    expect(screen.getByTestId("ownership-split")).toBeEnabled();
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    expect(record.mock.calls[0]![0]).not.toHaveProperty("paidWithBenefitId");
  });

  it("in Pessoal, sends the benefit without ownership; hidden with installments or no benefit (BR2.4)", async () => {
    const record = quickAdd({ organizerId: "org", organizerName: "Pessoal", people: null });
    await userEvent.type(screen.getByTestId("amount-input"), "6000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    expect(screen.getByTestId("paid-with-lock")).toBeEmptyDOMElement();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(screen.queryByTestId("paid-with")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(screen.getByTestId("paid-with-account")).toBeChecked();
    await userEvent.click(screen.getByTestId("paid-with-vr"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    const sent = record.mock.calls[0]![0];
    expect(sent.paidWithBenefitId).toBe("b-vr");
    expect(sent).not.toHaveProperty("ownership");
  });

  it("is not shown without an active benefit", () => {
    quickAdd({ benefits: [] });
    expect(screen.queryByRole("radiogroup", { name: "Pago com" })).not.toBeInTheDocument();
  });
});
