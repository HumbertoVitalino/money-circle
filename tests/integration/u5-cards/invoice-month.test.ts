import { describe, expect, it } from "vitest";
import { invoiceMonth } from "@/cards/domain/invoice-month";
import { firstInstallmentMonth } from "@/ledger/domain/installment-rules";
import { adminSql } from "../support/db";

// Intent 261206, U5 (NFR8.10; BR3.3): app.invoice_month, the month the card trigger writes, is the
// same as firstInstallmentMonth and as the Cards domain's invoiceMonth on every day of 2026 to 2028
// with the closing days 1, 15, 28, 29, 30 and 31 (February with 31, the last day of the month, the
// closing day itself and the turn of the year).
const admin = adminSql();

describe("app.invoice_month against TypeScript", () => {
  it("answers the same month on every day of 2026 to 2028", async () => {
    const rows = await admin<{ day: string; closing: number; month: string }[]>`
      select to_char(d, 'YYYY-MM-DD') as day, c as closing,
             app.invoice_month(d::date, c) as month
      from generate_series('2026-01-01'::date, '2028-12-31'::date, interval '1 day') as d,
           unnest(array[1, 15, 28, 29, 30, 31]) as c
      order by 1, 2`;
    expect(rows).toHaveLength(1096 * 6);
    const differences = rows.filter(
      (r) =>
        r.month !== firstInstallmentMonth(r.day, r.closing) ||
        r.month !== invoiceMonth(r.day, r.closing),
    );
    expect(differences).toEqual([]);
  });

  it("covers the edge cases by name", async () => {
    const [row] = await admin<Record<string, string>[]>`
      select app.invoice_month('2026-02-28', 31) as feb_last,
             app.invoice_month('2028-02-29', 30) as leap,
             app.invoice_month('2026-12-25', 25) as on_closing,
             app.invoice_month('2026-12-26', 25) as next_year,
             app.invoice_month('2026-01-31', 31) as last_day`;
    expect(row).toEqual({
      feb_last: "2026-02",
      leap: "2028-02",
      on_closing: "2026-12",
      next_year: "2027-01",
      last_day: "2026-01",
    });
  });

  it("is immutable and executable by authenticated, without data", async () => {
    const [row] = await admin<{ volatile: string; definer: boolean; exec: boolean }[]>`
      select p.provolatile as volatile, p.prosecdef as definer,
             has_function_privilege('authenticated', p.oid, 'execute') as exec
      from pg_proc p where p.oid = 'app.invoice_month(date, integer)'::regprocedure`;
    expect(row).toEqual({ volatile: "i", definer: false, exec: true });
  });
});
