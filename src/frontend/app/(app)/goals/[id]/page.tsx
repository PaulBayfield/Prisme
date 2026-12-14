import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, Calendar, Target } from "lucide-react";

import { AddGoalValueDialog } from "@/components/add-goal-value-dialog";
import { BalanceChart } from "@/components/balance-chart";
import { DeleteGoalButton } from "@/components/delete-goal-button";
import { EditGoalDialog } from "@/components/edit-goal-dialog";
import { GoalPeriodHistoryChart, GoalPeriodSelect } from "@/components/goal-period-history";
import { KpiCard } from "@/components/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getAccounts,
  getCategories,
  getCurrentUserId,
  getSavingsGoalAccountHistory,
  getSavingsGoalById,
  getSavingsGoalCategoryHistory,
  getSavingsGoalValueHistory,
} from "@/lib/data";
import { getDisplayCurrency } from "@/lib/display-currency";
import { formatCurrency, formatDate } from "@/lib/format";

// Parses a period key ("2026-11" or "2026") back into its first day, for
// display only - the data layer already validated the key.
function periodKeyToDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month ? month - 1 : 0, 1);
}

export default async function GoalDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { id } = await params;
  const { period: requestedPeriod } = await searchParams;
  const userId = await getCurrentUserId();
  const goalId = Number(id);

  const goal = Number.isInteger(goalId) ? await getSavingsGoalById(userId, goalId) : undefined;
  if (!goal) {
    notFound();
  }

  const isManual = goal.source === "manual";
  const isAccountLinked = goal.source === "account";
  const isCategory = goal.source === "category";
  const [manualHistory, accountHistory, categoryHistory, categories, accounts] = await Promise.all([
    isManual ? getSavingsGoalValueHistory(goal.id) : Promise.resolve([]),
    isAccountLinked ? getSavingsGoalAccountHistory(goal) : Promise.resolve([]),
    isCategory
      ? getSavingsGoalCategoryHistory(userId, goal, requestedPeriod)
      : Promise.resolve({ periods: [], selectedKey: "", progress: [] }),
    getCategories(userId),
    getAccounts(userId),
  ]);
  const chartData = isManual
    ? manualHistory.map((point) => ({ date: point.valuedAt, balance: point.value }))
    : isAccountLinked
      ? accountHistory
      : categoryHistory.progress.map((point) => ({ date: point.date, balance: point.value }));

  const { code, rate } = await getDisplayCurrency();
  const t = await getTranslations("goals");
  const locale = await getLocale();
  const isYearly = goal.period === "yearly";

  // Category goals: everything below (KPIs, chart) follows the selected
  // period, the current one unless ?period= picks a past one.
  const currentPeriodKey = categoryHistory.periods.at(-1)?.key;
  const isCurrentPeriod = categoryHistory.selectedKey === currentPeriodKey;
  const formatPeriod = (key: string, style: "long" | "short") =>
    isYearly
      ? key
      : new Intl.DateTimeFormat(locale, {
          month: style,
          year: style === "long" ? "numeric" : undefined,
        }).format(periodKeyToDate(key));
  const periodPoints = categoryHistory.periods.map((point) => ({
    key: point.key,
    shortLabel: formatPeriod(point.key, "short"),
    label:
      point.key === currentPeriodKey
        ? t("currentPeriodSuffix", { period: formatPeriod(point.key, "long") })
        : formatPeriod(point.key, "long"),
    value: point.value,
  }));
  const selectedPeriodValue = isCategory
    ? (categoryHistory.periods.find((point) => point.key === categoryHistory.selectedKey)?.value ?? 0)
    : goal.value;
  const value = isCategory && !isCurrentPeriod ? selectedPeriodValue : goal.value;

  const remaining = Math.max(0, goal.targetAmount - value);
  const isComplete = value >= goal.targetAmount;
  const periodLabel = !isCategory
    ? null
    : isCurrentPeriod
      ? isYearly
        ? t("periodLabel.thisYear")
        : t("periodLabel.thisMonth")
      : formatPeriod(categoryHistory.selectedKey, "long");

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Button
        variant="ghost"
        size="sm"
        className="w-fit"
        nativeButton={false}
        render={<Link href="/goals" />}
      >
        <ArrowLeft className="size-4" />
        {t("back")}
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Target className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{goal.name}</h2>
            {goal.notes ? <p className="text-sm text-muted-foreground">{goal.notes}</p> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isComplete ? (
            <Badge className="border-transparent bg-positive/10 text-positive">{t("achieved")}</Badge>
          ) : null}
          <EditGoalDialog goal={goal} categories={categories} accounts={accounts} />
          <DeleteGoalButton goalId={goal.id} name={goal.name} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label={
            periodLabel
              ? isCurrentPeriod
                ? t("savedPeriod", { period: periodLabel })
                : t("savedIn", { period: periodLabel })
              : t("saved")
          }
          value={formatCurrency(value * rate, code)}
          icon={Target}
          hint={goal.accountLabel ?? undefined}
        />
        <KpiCard label={t("target")} value={formatCurrency(goal.targetAmount * rate, code)} icon={Target} />
        <KpiCard
          label={isComplete ? t("remaining") : t("remainingToSave")}
          value={formatCurrency(remaining * rate, code)}
          icon={Calendar}
          hint={
            (isManual || isAccountLinked) && goal.targetDate
              ? t("before", { date: formatDate(goal.targetDate) })
              : undefined
          }
        />
      </div>

      {isManual ? (
        <div className="flex justify-end">
          <AddGoalValueDialog goalId={goal.id} currentValue={goal.value} currency={goal.valueCurrency} />
        </div>
      ) : null}

      {isCategory && periodPoints.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("periodHistory")}</CardTitle>
            <CardDescription>{t("periodHistoryHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <GoalPeriodHistoryChart
              data={periodPoints}
              target={goal.targetAmount}
              selectedKey={categoryHistory.selectedKey}
              label={t("saved")}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            {periodLabel ? t("savingsEvolutionPeriod", { period: periodLabel }) : t("savingsEvolution")}
          </CardTitle>
          {isCategory && periodPoints.length > 0 ? (
            <CardAction>
              <GoalPeriodSelect
                periods={periodPoints}
                selectedKey={categoryHistory.selectedKey}
                label={t("selectPeriod")}
              />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <BalanceChart data={chartData} label={t("saved")} target={goal.targetAmount} />
        </CardContent>
      </Card>

      {isCategory ? (
        <p className="text-sm text-muted-foreground">
          {goal.accountLabel
            ? t("autoCalcWithAccount", {
                category: goal.categoryName ?? "",
                account: goal.accountLabel,
                period: periodLabel ?? "",
              })
            : t("autoCalcNoAccount", { category: goal.categoryName ?? "", period: periodLabel ?? "" })}
        </p>
      ) : null}
    </div>
  );
}
