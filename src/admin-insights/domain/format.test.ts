import { describe, expect, it } from "vitest";
import { formatCount, formatDay, formatInstant, formatMs, formatPerMille } from "./format";

describe("the panel's formats (NFR4)", () => {
  it("writes counts as 1.234", () => {
    expect(formatCount(1234)).toBe("1.234");
    expect(formatCount(1234567)).toBe("1.234.567");
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
  });

  it("writes rates with one decimal and a comma", () => {
    expect(formatPerMille(5)).toBe("0,5%");
    expect(formatPerMille(333)).toBe("33,3%");
    expect(formatPerMille(1000)).toBe("100,0%");
    expect(formatPerMille(0)).toBe("0,0%");
  });

  it("writes a day without requests as a dash", () => {
    expect(formatPerMille(null)).toBe("—");
  });

  it("writes days as dd/mm/aaaa and leaves anything else as it came", () => {
    expect(formatDay("2026-12-03")).toBe("03/12/2026");
    expect(formatDay("ontem")).toBe("ontem");
  });

  it("writes instants in the Brasília time", () => {
    expect(formatInstant(new Date("2026-12-13T02:30:00Z"))).toBe("12/12/2026 às 23:30");
    expect(formatInstant(new Date("2026-12-13T15:05:00Z"))).toBe("13/12/2026 às 12:05");
  });

  it("writes durations in ms, and their absence", () => {
    expect(formatMs(1312)).toBe("1.312 ms");
    expect(formatMs(null)).toBe("sem registros");
  });
});
