import { describe, expect, it } from "vitest";

import { buildDailySeries, buildDailyTotal, type Snapshot } from "./daily-series";

const NOW = new Date("2026-03-10T12:00:00Z");
const range = (from: string | null, to: string | null) => ({
  from: from ? new Date(`${from}T00:00:00Z`) : null,
  to: to ? new Date(`${to}T00:00:00Z`) : null,
});

describe("buildDailySeries", () => {
  it("emits one point per day and carries values forward", () => {
    const points = buildDailyTotal(
      [
        { key: "a", date: "2026-03-01T08:00:00Z", value: 100 },
        { key: "a", date: "2026-03-04T08:00:00Z", value: 150 },
      ],
      range("2026-03-01", "2026-03-06"),
      NOW,
    );
    expect(points.map((p) => [p.date.slice(0, 10), p.balance])).toEqual([
      ["2026-03-01", 100],
      ["2026-03-02", 100],
      ["2026-03-03", 100],
      ["2026-03-04", 150],
      ["2026-03-05", 150],
    ]);
  });

  it("carries each entity forward on its own instead of summing only same-day snapshots", () => {
    const snapshots: Snapshot[] = [
      { key: "current", date: "2026-03-01", value: 1000 },
      { key: "savings", date: "2026-03-01", value: 5000 }, // refreshed monthly
      { key: "current", date: "2026-03-02", value: 900 },
      { key: "current", date: "2026-03-03", value: 800 },
    ];
    const points = buildDailyTotal(snapshots, range("2026-03-01", "2026-03-04"), NOW);
    expect(points.map((p) => p.balance)).toEqual([6000, 5900, 5800]);
  });

  it("seeds the range with values captured before it starts", () => {
    const points = buildDailySeries(
      {
        balance: [{ key: "acc", date: "2026-03-05", value: 1000 }],
        netWorth: [
          { key: "acc", date: "2026-03-05", value: 1000 },
          { key: "house", date: "2026-01-15", value: 200000 }, // before range
        ],
      },
      range("2026-03-01", "2026-03-07"),
      NOW,
    );
    expect(points.map((p) => [p.date.slice(0, 10), p.balance, p.netWorth])).toEqual([
      ["2026-03-01", null, 200000],
      ["2026-03-02", null, 200000],
      ["2026-03-03", null, 200000],
      ["2026-03-04", null, 200000],
      ["2026-03-05", 1000, 201000],
      ["2026-03-06", 1000, 201000],
    ]);
  });

  it("keeps only the latest snapshot of a day", () => {
    const points = buildDailyTotal(
      [
        { key: "a", date: "2026-03-01T18:00:00Z", value: 30 },
        { key: "a", date: "2026-03-01T08:00:00Z", value: 10 },
      ],
      range("2026-03-01", "2026-03-02"),
      NOW,
    );
    expect(points).toEqual([{ date: "2026-03-01T00:00:00.000Z", balance: 30 }]);
  });

  it("stops at today for ranges ending in the future", () => {
    const points = buildDailyTotal(
      [{ key: "a", date: "2026-03-01", value: 1 }],
      range("2026-03-01", "2026-04-01"),
      NOW,
    );
    expect(points.at(-1)?.date.slice(0, 10)).toBe("2026-03-10");
    expect(points).toHaveLength(10);
  });

  it("starts at the first snapshot for the all-time range", () => {
    const points = buildDailyTotal([{ key: "a", date: "2026-03-08", value: 1 }], range(null, null), NOW);
    expect(points.map((p) => p.date.slice(0, 10))).toEqual(["2026-03-08", "2026-03-09", "2026-03-10"]);
  });

  it("returns nothing without snapshots", () => {
    expect(buildDailyTotal([], range("2026-03-01", "2026-03-05"), NOW)).toEqual([]);
  });
});
