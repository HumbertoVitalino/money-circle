// shared-kernel/contracts/result.v1.ts — owner: SharedKernel (contract 7)
export type DomainErrorCode =
  | "NOT_FOUND" // also every access by a non-member (FR6.8)
  | "FORBIDDEN" // a member without the role, e.g. a non-owner removing a member (AC4.6.2)
  | "VALIDATION" // invalid input, e.g. zero amount, closing day outside 1..31
  | "CONFLICT"; // duplicate category name, idempotency key reused with other data

export interface DomainErrorV1 {
  code: DomainErrorCode;
  /** Stable machine key for the UI text, e.g. "category.duplicate". Never contains personal or financial data. */
  reason: string;
  /** Field-level problems for VALIDATION. */
  fields?: { field: string; reason: string }[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainErrorV1 };
