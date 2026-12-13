// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type {
  AdminPanelV1,
  FunnelMetricV1,
} from "@/admin-insights/contracts/admin-insights-port.v1";
import { FUNNEL_METRICS_V1 } from "@/admin-insights/contracts/admin-insights-port.v1";
import { completeSeries } from "@/admin-insights/domain/metrics";
import { AdminPanel } from "./AdminPanel";

// Intent 261213 (FR3.3 to FR3.8, NFR4): the four sections, the pt-BR formats, "sem registro" for a
// day without a recording, and when the numbers were computed.

const COMPUTED_AT = new Date("2026-12-13T15:04:00Z"); // 12:04 in Brasília

function panel(overrides: Partial<AdminPanelV1> = {}): AdminPanelV1 {
  const funnel = Object.fromEntries(
    FUNNEL_METRICS_V1.map((metric, index) => [metric, { total: 1000 + index, yesterday: index }]),
  ) as Record<FunnelMetricV1, { total: number; yesterday: number }>;
  funnel.signups = { total: 1234, yesterday: 5 };
  const series = completeSeries("2026-12-10", "2026-12-12", [
    { day: "2026-12-12", metric: "signups", value: 5 },
    { day: "2026-12-12", metric: "expenses_recorded", value: 1500 },
    { day: "2026-12-10", metric: "signups", value: 0 },
  ]);
  if (!series.ok) throw new Error("series");
  return {
    overview: {
      computedAt: COMPUTED_AT,
      yesterday: "2026-12-12",
      funnel,
      usage: {
        active7d: 40,
        active30d: 1234,
        expensesYesterday: 57,
        peopleWithCard: 30,
        peopleWithSavingsBox: 12,
        peopleWithBenefit: 8,
      },
      health: {
        requests: 2000,
        unexpected: 10,
        records: 57,
        recordP95Ms: 1312,
        jobs: [
          {
            job: "purge_deletion_log",
            ranAt: new Date("2026-12-13T06:45:00Z"),
            ok: true,
            removed: 2,
            pending: 0,
          },
          {
            job: "record_daily_metrics",
            ranAt: new Date("2026-12-13T06:00:00Z"),
            ok: false,
            removed: 0,
            pending: 0,
          },
        ],
      },
    },
    days: 30,
    series: series.value,
    lastRecordedAt: new Date("2026-12-13T06:00:01Z"),
    ...overrides,
  };
}

describe("AdminPanel", () => {
  it("shows the four sections and when the totals were computed (FR3.8)", () => {
    render(<AdminPanel panel={panel()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Painel administrativo");
    for (const name of ["Funil", "Uso", "Saúde técnica", "Série"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByTestId("admin-computed-at")).toHaveTextContent(
      "Números calculados agora, em 13/12/2026 às 12:04.",
    );
    expect(screen.getByTestId("admin-series-note")).toHaveTextContent(
      "Última gravação diária em 13/12/2026 às 03:00.",
    );
  });

  it("writes the numbers as 1.234, rates with one decimal and days as dd/mm/aaaa (NFR4)", () => {
    render(<AdminPanel panel={panel()} />);
    expect(screen.getByTestId("admin-funnel-signups-total")).toHaveTextContent("1.234");
    expect(screen.getByTestId("admin-funnel-signups-yesterday")).toHaveTextContent("5");
    expect(screen.getByTestId("admin-funnel-note")).toHaveTextContent("ontem (12/12/2026)");
    expect(screen.getByTestId("admin-usage-active-30d")).toHaveTextContent("1.234");
    expect(screen.getByTestId("admin-health-requests")).toHaveTextContent("2.000");
    expect(screen.getByTestId("admin-health-unexpected")).toHaveTextContent("10 (0,5%)");
    expect(screen.getByTestId("admin-health-record-p95")).toHaveTextContent("1.312 ms");
    const funnel = screen.getByTestId("admin-funnel");
    expect(within(funnel).getAllByRole("row")).toHaveLength(9);
    expect(within(funnel).getByText("Aceites em “Antes de começar”")).toBeInTheDocument();
  });

  it("shows each job's last run, whether it worked and its counts (FR3.6)", () => {
    render(<AdminPanel panel={panel()} />);
    expect(screen.getByTestId("admin-job-purge_deletion_log")).toHaveTextContent(
      "Limpar o registro de exclusões13/12/2026 às 03:45 · deu certo · removidos: 2, pendentes: 0",
    );
    expect(screen.getByTestId("admin-job-record_daily_metrics")).toHaveTextContent(
      "falhou · linhas gravadas: 0",
    );
  });

  it("shows a day without a recording as 'sem registro', never zero (FR3.7)", () => {
    render(<AdminPanel panel={panel()} />);
    const rows = within(screen.getByTestId("admin-series-table")).getAllByRole("row");
    // Header, then the newest day first.
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent("12/12/2026");
    expect(screen.getByTestId("admin-series-day-2026-12-12")).toHaveTextContent("1.500");
    const missing = screen.getByTestId("admin-series-day-2026-12-11");
    expect(within(missing).getAllByText("sem registro")).toHaveLength(9);
    const zero = screen.getByTestId("admin-series-day-2026-12-10");
    expect(within(zero).getAllByRole("cell")[0]).toHaveTextContent("0");
  });

  it("switches between 30 and 90 days through the address", () => {
    const { unmount } = render(<AdminPanel panel={panel()} />);
    expect(screen.getByTestId("admin-series-30")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("admin-series-90")).toHaveAttribute("href", "/admin?dias=90");
    unmount();
    render(<AdminPanel panel={panel({ days: 90 })} />);
    expect(screen.getByTestId("admin-series-90")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("admin-series-30")).toHaveAttribute("href", "/admin");
  });

  it("handles a quiet day: no request, no record, no job and no recording yet", () => {
    const base = panel();
    render(
      <AdminPanel
        panel={{
          ...base,
          overview: {
            ...base.overview,
            health: { requests: 0, unexpected: 0, records: 0, recordP95Ms: null, jobs: [] },
          },
          lastRecordedAt: null,
        }}
      />,
    );
    expect(screen.getByTestId("admin-health-unexpected")).toHaveTextContent("0 (—)");
    expect(screen.getByTestId("admin-health-record-p95")).toHaveTextContent("sem registros");
    expect(screen.getByTestId("admin-health-no-jobs")).toHaveTextContent(
      "Nenhuma tarefa rodou ainda.",
    );
    expect(screen.getByTestId("admin-series-note")).toHaveTextContent(
      "A série ainda não tem nenhuma gravação.",
    );
  });

  it("shows no name, email or amount in reais (FR3.3)", () => {
    const { container } = render(<AdminPanel panel={panel()} />);
    expect(container.textContent).not.toMatch(/R\$|@/);
  });
});
