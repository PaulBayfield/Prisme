// Turns sparse value snapshots (an account balance captured whenever the
// worker ran, an asset value typed in once a month, a debt updated once a
// quarter...) into one point per calendar day, so every evolution chart has
// a continuous line instead of only plotting the days something changed.
//
// Two rules matter for correctness:
//   1. Each *entity* (one account, one asset, one debt...) carries its own
//      last known value forward. Summing only the entities that happened to
//      have a snapshot on a given day makes the total dip on every day a
//      monthly-refreshed account or asset wasn't updated.
//   2. Snapshots from *before* the selected range seed the carry-forward.
//      Without that, an asset last valued before the range start counts as
//      0 for the whole range (e.g. net worth collapsing onto the balance).
//
// Days are UTC calendar days ("YYYY-MM-DD"), matching date_trunc('day', ...)
// on the UTC database/containers the app runs in.

import type { DateRange } from "./types";

export interface Snapshot {
  // Which entity this value belongs to - e.g. an account internal id or
  // "asset:12". Only needs to be unique within one series.
  key: string;
  // Any ISO timestamp or "YYYY-MM-DD" - only its UTC day is used.
  date: string;
  value: number;
}

export type SeriesInput = Record<string, Snapshot[]>;

export type DailyPoint<K extends string> = { date: string } & { [P in K]: number | null };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function dayKey(date: string | Date): string {
  return (typeof date === "string" ? new Date(date.length === 10 ? `${date}T00:00:00Z` : date) : date)
    .toISOString()
    .slice(0, 10);
}

function addDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + MS_PER_DAY).toISOString().slice(0, 10);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

interface Cursor {
  points: { day: string; value: number }[];
  index: number;
  current: number | null;
}

// Per-entity snapshots, sorted by day with only the latest value per day
// kept (input order breaks ties - later wins).
function cursorsFor(snapshots: Snapshot[]): Cursor[] {
  const byKey = new Map<string, Map<string, { value: number; time: number }>>();
  for (const snapshot of snapshots) {
    const day = dayKey(snapshot.date);
    const time = Date.parse(snapshot.date.length === 10 ? `${snapshot.date}T00:00:00Z` : snapshot.date);
    let days = byKey.get(snapshot.key);
    if (!days) {
      days = new Map();
      byKey.set(snapshot.key, days);
    }
    const existing = days.get(day);
    if (!existing || time >= existing.time) days.set(day, { value: snapshot.value, time });
  }
  return Array.from(byKey.values()).map((days) => ({
    points: Array.from(days.entries())
      .map(([day, { value }]) => ({ day, value }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    index: 0,
    current: null,
  }));
}

// Sum of every entity's latest known value as of `day`, or null when no
// entity of the series has any value yet.
function valueAt(cursors: Cursor[], day: string): number | null {
  let total = 0;
  let any = false;
  for (const cursor of cursors) {
    while (cursor.index < cursor.points.length && cursor.points[cursor.index].day <= day) {
      cursor.current = cursor.points[cursor.index].value;
      cursor.index++;
    }
    if (cursor.current !== null) {
      total += cursor.current;
      any = true;
    }
  }
  return any ? round(total) : null;
}

// The days the chart should cover: from the range start (or, for "Tout",
// the first snapshot) to the range end, capped at today - a "Ce mois-ci"
// range ends on the 1st of next month, and there's nothing to plot for days
// that haven't happened yet. When a bounded range starts before any data
// exists, the leading days are skipped rather than drawn as empty.
function dayBounds(
  allCursors: Cursor[],
  range: DateRange | undefined,
  now: Date,
): { start: string; end: string } | null {
  let earliest: string | null = null;
  for (const cursor of allCursors) {
    const first = cursor.points[0]?.day;
    if (first && (earliest === null || first < earliest)) earliest = first;
  }
  if (earliest === null) return null;

  const today = dayKey(now);
  let end = range?.to ? dayKey(new Date(range.to.getTime() - 1)) : today;
  if (end > today) end = today;
  let start = range?.from ? dayKey(range.from) : earliest;
  if (start < earliest) start = earliest;
  if (start > end) return null;
  return { start, end };
}

// Builds one point per day with one field per series - e.g.
// buildDailySeries({ balance: accountSnapshots, netWorth: [...] }, range).
// Each series' value is the sum over its entities; null until the first
// snapshot of that series.
export function buildDailySeries<K extends string>(
  series: Record<K, Snapshot[]>,
  range?: DateRange,
  now: Date = new Date(),
): DailyPoint<K>[] {
  const keys = Object.keys(series) as K[];
  const cursorsByKey = new Map<K, Cursor[]>(keys.map((key) => [key, cursorsFor(series[key])]));
  const bounds = dayBounds(Array.from(cursorsByKey.values()).flat(), range, now);
  if (!bounds) return [];

  const points: DailyPoint<K>[] = [];
  for (let day = bounds.start; day <= bounds.end; day = addDay(day)) {
    const point = { date: `${day}T00:00:00.000Z` } as DailyPoint<K>;
    for (const key of keys) {
      (point as Record<string, number | null | string>)[key] = valueAt(cursorsByKey.get(key)!, day);
    }
    points.push(point);
  }
  return points;
}

// Single-series convenience in the { date, balance } shape the existing
// BalanceChart and reports already consume. Days before the first snapshot
// are dropped instead of being returned as null.
export function buildDailyTotal(
  snapshots: Snapshot[],
  range?: DateRange,
  now: Date = new Date(),
): { date: string; balance: number }[] {
  return buildDailySeries({ balance: snapshots }, range, now)
    .filter((point): point is { date: string; balance: number } => point.balance !== null);
}
