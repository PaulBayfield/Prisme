// Calendar periods for recurring ("category") savings goals - a month or a
// year - so the goal detail page can show past periods next to the current
// one. Pure functions (no DB, no server-only) so they can be unit tested.
//
// Day keys are "YYYY-MM-DD" in the server's local time, the same calendar
// days the data layer groups transactions by (the app runs in UTC).

export type RecurringPeriod = "monthly" | "yearly";

// How many periods (current one included) the history covers.
export const GOAL_HISTORY_LENGTH: Record<RecurringPeriod, number> = {
  monthly: 12,
  yearly: 5,
};

export interface GoalPeriod {
  // "2026-11" for a month, "2026" for a year - stable, URL-friendly.
  key: string;
  // First day of the period, inclusive.
  from: Date;
  // First day of the next period, exclusive.
  to: Date;
}

export function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// The period `offset` steps before the current one (0 = current).
export function periodAt(period: RecurringPeriod, offset: number, now: Date = new Date()): GoalPeriod {
  if (period === "yearly") {
    const year = now.getFullYear() - offset;
    return { key: String(year), from: new Date(year, 0, 1), to: new Date(year + 1, 0, 1) };
  }
  const from = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
  return { key: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}`, from, to };
}

// The last `count` periods, oldest first, current one last.
export function listGoalPeriods(
  period: RecurringPeriod,
  count: number = GOAL_HISTORY_LENGTH[period],
  now: Date = new Date(),
): GoalPeriod[] {
  return Array.from({ length: count }, (_, index) => periodAt(period, count - 1 - index, now));
}

// Sum of the daily totals falling in each period.
export function sumByPeriod(
  dailyTotals: { day: string; total: number }[],
  periods: GoalPeriod[],
): { key: string; from: string; value: number }[] {
  return periods.map((p) => {
    const fromKey = toDayKey(p.from);
    const toKey = toDayKey(p.to);
    const value = dailyTotals
      .filter((point) => point.day >= fromKey && point.day < toKey)
      .reduce((sum, point) => sum + point.total, 0);
    return { key: p.key, from: fromKey, value };
  });
}

// Running total, one point per day from the period's first day through its
// last day - or today, for the current period. Days without a matching
// transaction carry the total forward so the line doesn't jump.
export function cumulativeProgress(
  dailyTotals: { day: string; total: number }[],
  goalPeriod: GoalPeriod,
  now: Date = new Date(),
): { date: string; value: number }[] {
  const totalByDay = new Map(dailyTotals.map((point) => [point.day, point.total]));
  const lastDay = new Date(goalPeriod.to.getFullYear(), goalPeriod.to.getMonth(), goalPeriod.to.getDate() - 1);
  const end = lastDay < now ? lastDay : now;

  const points: { date: string; value: number }[] = [];
  let running = 0;
  for (const cursor = new Date(goalPeriod.from); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const key = toDayKey(cursor);
    running += totalByDay.get(key) ?? 0;
    points.push({ date: key, value: running });
  }
  return points;
}
