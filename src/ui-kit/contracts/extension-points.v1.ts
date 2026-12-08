// ui-kit/contracts/extension-points.v1.ts — owner: UiKit
import type { ComponentType } from "react";

/** Perfil (T13): each Unit registers its own items. */
export interface ProfileItemV1 {
  id: string; // e.g. "cards" (U4), "export" (U5), "delete-account" (U7)
  label: string; // pt-BR
  order: number;
  href: string;
  destructive?: boolean;
}

/** QuickAdd "Mais opções" and the edit screen (T4, T6): each Unit adds a section. */
export interface TransactionFormSectionV1 {
  id: string; // "description" (U4), "recurring" (U4), "installments" (U4), "split-mode" (U6)
  order: number;
  visibleWhen: (ctx: {
    organizerKind: "personal" | "shared";
    activeMemberCount: number;
    mode: "create" | "edit";
  }) => boolean;
  Component: ComponentType<{ ctx: unknown }>; // section-specific props are typed by the owning Unit
}

/**
 * Intent 261206, U3: "de quem é" a row, with the names and the point of view the marks of BR7.3
 * and BR6.3 need. Replaces the `splitMode` of U6.
 */
export interface RowOwnershipV1 {
  ownership: "split" | "author" | "member";
  authorMembershipId: string;
  ownerMembershipId: string | null;
  confirmationStatus: "pending" | "confirmed" | "refused" | null;
  confirmationRevision: number;
  ownerEnded: boolean;
  /** The labels of the author and of the named membership ("ex-membro" once ended). */
  authorName: string;
  ownerName: string | null;
  /** The viewer's own active membership in the organizer. */
  viewerMembershipId: string;
}

/** TransactionRow marks (T5). */
export interface TransactionMarkV1 {
  id: string; // "recurring", "installment" (U4), "ownership" (U6 entry, intent 261206 U3)
  render: (tx: {
    recurring: boolean;
    installment: { number: number; count: number } | null;
    /** Intent 261206, U3: null in Pessoal. */
    ownership: RowOwnershipV1 | null;
  }) => string | null;
}

/** Organizer tabs (T5): Lançamentos (U1), Resumo (U5), Divisão (U6), Membros (U3). */
export interface OrganizerTabV1 {
  id: string;
  label: string;
  order: number;
  /** Optional, added by U3: the address of the tab's screen (for example "/membros"). */
  href?: string;
  visibleWhen: (ctx: {
    organizerKind: "personal" | "shared";
    activeMemberCount: number;
  }) => boolean;
}

/**
 * OrganizerSwitcher (U3): optional balance slot filled by U5. Intent 261206, U4 (BR7.3): the cents
 * are each organizer's expenses of the month (MonthlyOverviewPortV2), never a balance; the shape
 * does not change.
 */
export interface OrganizerSwitcherBalanceSlotV1 {
  getBalances: (organizerIds: string[]) => Promise<Map<string, number>>; // cents
}
