// The administrator's panel (intent 261213-pre-release-admin, FR3.3 to FR3.8, NFR4): only
// aggregate counts, in four sections: "Funil", "Uso", "Saúde técnica" and "Série". Mobile first,
// pt-BR formats (1.234, 0,5%, dd/mm/aaaa). The series window changes through the address
// (`?dias=90`), so the panel needs no client code. No screen links here (FR3.2).
import Link from "next/link";
import type { ReactNode } from "react";
import type { AdminPanelV1 } from "@/admin-insights/contracts/admin-insights-port.v1";
import {
  formatCount,
  formatDay,
  formatInstant,
  formatMs,
  formatPerMille,
} from "@/admin-insights/domain/format";
import {
  errorRatePerMille,
  FUNNEL_METRICS,
  jobLabel,
  SERIES_METRICS,
} from "@/admin-insights/domain/metrics";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export const NO_RECORD = "sem registro";

function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="pt-8" data-testid={id}>
      <h2 id={`${id}-title`} className="text-lg leading-[26px] font-semibold">
        {title}
      </h2>
      {note ? (
        <p className="pt-1 text-sm text-muted-foreground" data-testid={`${id}-note`}>
          {note}
        </p>
      ) : null}
      <div className="pt-3">{children}</div>
    </section>
  );
}

function Figure({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <dt className="text-[15px]">{label}</dt>
      <dd className="text-[15px] font-semibold tabular-nums" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

export function AdminPanel({ panel }: { panel: AdminPanelV1 }) {
  const { overview, series, days, lastRecordedAt } = panel;
  const { usage, health } = overview;
  const yesterday = formatDay(overview.yesterday);
  const newestFirst = [...series].reverse();

  return (
    <>
      <header className="pt-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="type-title">Painel administrativo</h1>
          <ThemeToggle />
        </div>
        <p className="pt-2 text-sm text-muted-foreground" data-testid="admin-computed-at">
          Números calculados agora, em {formatInstant(overview.computedAt)}. Só contagens, sem
          nenhuma pessoa.
        </p>
      </header>

      <main>
        <Section
          id="admin-funnel"
          title="Funil"
          note={`Total desde o início e ontem (${yesterday}).`}
        >
          <div className="rounded-lg bg-card px-4">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Funil: total desde o início e ontem</caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">
                    Número
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Total
                  </th>
                  <th scope="col" className="py-2 pl-4 text-right font-medium">
                    Ontem
                  </th>
                </tr>
              </thead>
              <tbody>
                {FUNNEL_METRICS.map(({ metric, label }) => (
                  <tr key={metric} className="border-b border-border last:border-b-0">
                    <th scope="row" className="py-3 pr-2 font-normal">
                      {label}
                    </th>
                    <td
                      className="py-3 text-right font-semibold tabular-nums"
                      data-testid={`admin-funnel-${metric}-total`}
                    >
                      {formatCount(overview.funnel[metric].total)}
                    </td>
                    <td
                      className="py-3 pl-4 text-right tabular-nums"
                      data-testid={`admin-funnel-${metric}-yesterday`}
                    >
                      {formatCount(overview.funnel[metric].yesterday)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          id="admin-usage"
          title="Uso"
          note="Pessoa ativa é quem registrou ao menos um lançamento no período."
        >
          <dl className="rounded-lg bg-card px-4">
            <Figure
              label="Pessoas ativas em 7 dias"
              value={formatCount(usage.active7d)}
              testId="admin-usage-active-7d"
            />
            <Figure
              label="Pessoas ativas em 30 dias"
              value={formatCount(usage.active30d)}
              testId="admin-usage-active-30d"
            />
            <Figure
              label={`Gastos registrados ontem (${yesterday})`}
              value={formatCount(usage.expensesYesterday)}
              testId="admin-usage-expenses-yesterday"
            />
            <Figure
              label="Pessoas com cartão ativo"
              value={formatCount(usage.peopleWithCard)}
              testId="admin-usage-cards"
            />
            <Figure
              label="Pessoas com caixinha ativa"
              value={formatCount(usage.peopleWithSavingsBox)}
              testId="admin-usage-savings"
            />
            <Figure
              label="Pessoas com VR/VA ativo"
              value={formatCount(usage.peopleWithBenefit)}
              testId="admin-usage-benefits"
            />
          </dl>
        </Section>

        <Section id="admin-health" title="Saúde técnica" note={`Pedidos de ontem (${yesterday}).`}>
          <dl className="rounded-lg bg-card px-4">
            <Figure
              label="Pedidos"
              value={formatCount(health.requests)}
              testId="admin-health-requests"
            />
            <Figure
              label="Erros inesperados"
              value={`${formatCount(health.unexpected)} (${formatPerMille(
                errorRatePerMille(health.requests, health.unexpected),
              )})`}
              testId="admin-health-unexpected"
            />
            <Figure
              label="p95 do registro de lançamento"
              value={formatMs(health.recordP95Ms)}
              testId="admin-health-record-p95"
            />
          </dl>
          <h3 className="pt-4 text-sm font-semibold text-muted-foreground">Tarefas agendadas</h3>
          {health.jobs.length === 0 ? (
            <p className="pt-2 text-[15px]" data-testid="admin-health-no-jobs">
              Nenhuma tarefa rodou ainda.
            </p>
          ) : (
            <ul className="mt-2 rounded-lg bg-card px-4" data-testid="admin-health-jobs">
              {health.jobs.map((run) => (
                <li
                  key={run.job}
                  className="border-b border-border py-3 last:border-b-0"
                  data-testid={`admin-job-${run.job}`}
                >
                  <p className="text-[15px] font-medium">{jobLabel(run.job)}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatInstant(run.ranAt)} · {run.ok ? "deu certo" : "falhou"} ·{" "}
                    {run.job === "record_daily_metrics"
                      ? `linhas gravadas: ${formatCount(run.removed)}`
                      : `removidos: ${formatCount(run.removed)}, pendentes: ${formatCount(run.pending)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          id="admin-series"
          title="Série"
          note={
            lastRecordedAt
              ? `Última gravação diária em ${formatInstant(lastRecordedAt)}.`
              : "A série ainda não tem nenhuma gravação."
          }
        >
          <nav aria-label="Período da série" className="flex gap-2 pb-3">
            {([30, 90] as const).map((option) => (
              <Link
                key={option}
                href={option === 30 ? "/admin" : "/admin?dias=90"}
                aria-current={option === days ? "page" : undefined}
                data-testid={`admin-series-${option}`}
                className={
                  option === days
                    ? "rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                    : "rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground"
                }
              >
                {option} dias
              </Link>
            ))}
          </nav>
          <div
            role="region"
            aria-label={`Série dos últimos ${days} dias`}
            tabIndex={0}
            className="overflow-x-auto rounded-lg bg-card"
            data-testid="admin-series-table"
          >
            <table className="w-max min-w-full text-left text-sm">
              <caption className="sr-only">
                Série diária dos últimos {days} dias, do mais recente ao mais antigo
              </caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="sticky left-0 bg-card px-3 py-2 font-medium">
                    Dia
                  </th>
                  {SERIES_METRICS.map(({ metric, label }) => (
                    <th key={metric} scope="col" className="px-3 py-2 text-right font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {newestFirst.map((day) => (
                  <tr
                    key={day.day}
                    className="border-b border-border last:border-b-0"
                    data-testid={`admin-series-day-${day.day}`}
                  >
                    <th scope="row" className="sticky left-0 bg-card px-3 py-2 font-normal">
                      {formatDay(day.day)}
                    </th>
                    {SERIES_METRICS.map(({ metric }) => {
                      const value = day.values[metric];
                      return (
                        <td
                          key={metric}
                          className={
                            value === null
                              ? "px-3 py-2 text-right text-muted-foreground"
                              : "px-3 py-2 text-right tabular-nums"
                          }
                        >
                          {value === null ? NO_RECORD : formatCount(value)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </main>
    </>
  );
}
