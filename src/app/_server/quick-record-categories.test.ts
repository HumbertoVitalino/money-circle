import { afterEach, describe, expect, it, vi } from "vitest";
import type { CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import { fail, ok } from "@/shared-kernel/result";
import { type CountUsage, orderByUse, USAGE_TIMEOUT_MS } from "./quick-record-categories";

const PERSON = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const SESSION_ID = "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d";
const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

const CATEGORIES: CategoryNameV1[] = ["Alimentação", "Mercado", "Pet"].map((name) => ({
  categoryId: `id-${name}`,
  name,
  kind: "expense",
  archived: false,
}));

function run(count: CountUsage) {
  const lines: Record<string, unknown>[] = [];
  const metrics: string[] = [];
  const result = orderByUse(
    {
      personId: PERSON,
      sessionId: SESSION_ID,
      organizerId: ORGANIZER,
      kind: "expense",
      categories: CATEGORIES,
    },
    {
      correlationId: CORRELATION,
      count,
      observe: {
        sink: (line) => void lines.push(JSON.parse(line) as Record<string, unknown>),
        schedule: (task) => void task(),
        recordMetric: async (route, outcome) => void metrics.push(`${route}:${outcome}`),
      },
    },
  );
  const names = async () => (await result).map((c) => c.name);
  return { names, lines, metrics };
}

const DEFAULT_ORDER = ["Alimentação", "Mercado", "Pet"];

afterEach(() => {
  vi.useRealTimers();
});

describe("quick record order composition (F6, BR7.4, NFR9.8)", () => {
  it("puts the most used first and logs and measures category.order", async () => {
    const count = vi.fn<CountUsage>(async () => ok([{ categoryId: "id-Pet", uses: 3 }]));
    const { names, lines, metrics } = run(count);
    expect(await names()).toEqual(["Pet", "Alimentação", "Mercado"]);
    expect(count).toHaveBeenCalledWith(
      expect.objectContaining({
        personId: PERSON,
        sessionId: SESSION_ID,
        organizerId: ORGANIZER,
        kind: "expense",
      }),
    );
    expect(lines).toEqual([
      expect.objectContaining({
        route: "category.order",
        outcome: "ok",
        correlationId: CORRELATION,
      }),
    ]);
    expect(metrics).toEqual(["category.order:ok"]);
    expect(JSON.stringify(lines)).not.toContain("Pet");
  });

  it("keeps the default order when the count fails, and warns without data", async () => {
    const { names, lines } = run(async () => {
      throw new TypeError("timeout counting Pet of ana@exemplo.com");
    });
    expect(await names()).toEqual(DEFAULT_ORDER);
    expect(lines[0]).toMatchObject({
      level: "warn",
      route: "category.usage_unavailable",
      errorType: "TypeError",
      correlationId: CORRELATION,
    });
    expect(lines[1]).toMatchObject({ route: "category.order", outcome: "ok" });
    expect(JSON.stringify(lines)).not.toMatch(/Pet|ana@exemplo\.com/);
  });

  it("keeps the default order when the count is refused", async () => {
    const { names, lines } = run(async () => fail("NOT_FOUND", "organizer.not_found"));
    expect(await names()).toEqual(DEFAULT_ORDER);
    expect(lines[0]).toMatchObject({
      route: "category.usage_unavailable",
      outcome: "NOT_FOUND",
    });
  });

  it("stops waiting after 1 s and keeps the default order", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { names, lines } = run(() => new Promise(() => {}));
    let settled = false;
    const result = names().then((list) => {
      settled = true;
      return list;
    });
    await vi.advanceTimersByTimeAsync(USAGE_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual(DEFAULT_ORDER);
    expect(USAGE_TIMEOUT_MS).toBe(1_000);
    expect(lines[0]).toMatchObject({
      route: "category.usage_unavailable",
      errorType: "UsageTimeoutError",
    });
  });
});
