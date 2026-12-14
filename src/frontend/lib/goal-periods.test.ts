import { describe, expect, it } from "vitest";

import { cumulativeProgress, listGoalPeriods, periodAt, sumByPeriod } from "./goal-periods";

const now = new Date(2026, 11, 14, 15, 0, 0); // 14 Dec 2026

describe("periodAt", () => {
  it("returns the current and previous months", () => {
    expect(periodAt("monthly", 0, now).key).toBe("2026-12");
    expect(periodAt("monthly", 1, now).key).toBe("2026-11");
    expect(periodAt("monthly", 12, now).key).toBe("2025-12");
  });

  it("returns years", () => {
    const year = periodAt("yearly", 2, now);
    expect(year.key).toBe("2024");
    expect(year.from).toEqual(new Date(2024, 0, 1));
    expect(year.to).toEqual(new Date(2025, 0, 1));
  });
});

describe("listGoalPeriods", () => {
  it("lists periods oldest first, current last", () => {
    const periods = listGoalPeriods("monthly", 3, now);
    expect(periods.map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
  });
});

describe("sumByPeriod", () => {
  it("sums daily totals into their period", () => {
    const periods = listGoalPeriods("monthly", 2, now);
    const totals = sumByPeriod(
      [
        { day: "2026-10-31", total: 999 },
        { day: "2026-11-01", total: 10 },
        { day: "2026-11-30", total: 5 },
        { day: "2026-12-02", total: 7 },
      ],
      periods,
    );
    expect(totals).toEqual([
      { key: "2026-11", from: "2026-11-01", value: 15 },
      { key: "2026-12", from: "2026-12-01", value: 7 },
    ]);
  });
});

describe("cumulativeProgress", () => {
  it("stops at today for the current period", () => {
    const points = cumulativeProgress([{ day: "2026-12-03", total: 20 }], periodAt("monthly", 0, now), now);
    expect(points).toHaveLength(14);
    expect(points[1]).toEqual({ date: "2026-12-02", value: 0 });
    expect(points[2]).toEqual({ date: "2026-12-03", value: 20 });
    expect(points.at(-1)).toEqual({ date: "2026-12-14", value: 20 });
  });

  it("covers the whole month for a past period", () => {
    const points = cumulativeProgress(
      [
        { day: "2026-11-05", total: 10 },
        { day: "2026-11-30", total: 5 },
      ],
      periodAt("monthly", 1, now),
      now,
    );
    expect(points).toHaveLength(30);
    expect(points.at(-1)).toEqual({ date: "2026-11-30", value: 15 });
  });
});
