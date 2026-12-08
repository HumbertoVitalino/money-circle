// income-split/contracts/income-split-port.v1.ts — owner: IncomeSplit (contract 3, intent 261206)
// Born in U4: the caller's own share of each month of her shared organizers, for the
// PersonalBalance and the Pendências, without any income value (ADR-016; NFR2.25). The status
// comes in the order of BR3.2: frozen, then no-split (fewer than 2 active members), then waiting,
// then complete. The organizers the caller left come up to the exit month, with `left: true`.
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

/** BR2.2: who a waiting split is missing, in text; never an income. */
export interface MissingMemberV1 {
  label: string;
  reason: "no-income" | "no-consent";
  isCaller: boolean;
}

export type MySplitShareV1 =
  | {
      organizerId: OrganizerId;
      month: MonthRef;
      left: boolean;
      status: "complete" | "frozen";
      /** 6000 = 60,00 %. */
      proportionBasisPoints: number;
      shareCents: number;
      hasSplitExpenses: boolean;
    }
  | {
      organizerId: OrganizerId;
      month: MonthRef;
      left: false;
      status: "waiting";
      hasSplitExpenses: boolean;
      missingMembers: MissingMemberV1[];
    }
  | {
      organizerId: OrganizerId;
      month: MonthRef;
      left: false;
      /** Fewer than 2 active members: 100% of the split total, no waiting. */
      status: "no-split";
      hasSplitExpenses: boolean;
    }
  | {
      organizerId: OrganizerId;
      month: MonthRef;
      left: true;
      /** BR3.3: an organizer the caller left, month not frozen. */
      status: "left-unsettled";
    };

export type WaitingSplitV1 = Extract<MySplitShareV1, { status: "waiting" }>;

export interface IncomeSplitPortV1 {
  /**
   * One entry per (shared organizer of the caller, month) in [from, to], plus the months of the
   * organizers she left up to the exit month (left: true). Never an income value. Reads
   * app.my_month_splits and app.my_left_month_splits, always both (NFR2.24).
   */
  getMyShares(from: MonthRef, to: MonthRef): Promise<Result<MySplitShareV1[]>>;
  /** Waiting splits of the caller's active organizers in [from, to], for Pendências (BR6.3). */
  listWaitingSplits(from: MonthRef, to: MonthRef): Promise<Result<WaitingSplitV1[]>>;
}
