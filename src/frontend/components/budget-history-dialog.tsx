"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ChartColumn } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";

import { BlurredYAxisTick } from "@/components/balance-chart";
import { useDisplayCurrency } from "@/components/display-currency-provider";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadBudgetHistory } from "@/lib/actions";
import { formatCurrency, formatEvolutionDate, getCurrencySymbol } from "@/lib/format";
import type { Budget, BudgetHistoryPoint } from "@/lib/types";
import { cn } from "@/lib/utils";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" | "good" }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "blur-sensitive mt-0.5 text-sm font-semibold tabular-nums",
          tone === "bad" && "text-destructive",
          tone === "good" && "text-positive",
        )}
      >
        {value}
      </p>
    </div>
  );
}

// Every month of a budget's spending since its category's first
// transaction - chart, summary and a month-by-month table. Opened from the
// chart icon on a BudgetCard; the full history is fetched only then (the
// budgets page itself ships the last 6 months for the card sparkline).
// Months are compared against the budget's *current* amount - past amounts
// aren't stored.
export function BudgetHistoryDialog({ budget }: { budget: Budget }) {
  const t = useTranslations("budgets.historyDialog");
  const tCommon = useTranslations("common");
  const { code, rate } = useDisplayCurrency();
  const [open, setOpen] = React.useState(false);
  const [history, setHistory] = React.useState<BudgetHistoryPoint[] | null>(null);
  const [error, setError] = React.useState(false);
  const [loading, startLoading] = React.useTransition();

  const load = React.useCallback(() => {
    startLoading(async () => {
      try {
        setHistory(await loadBudgetHistory(budget.categoryId));
        setError(false);
      } catch {
        setError(true);
      }
    });
  }, [budget.categoryId]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    // Refetch on every open - it's cheap, and spending changes after a sync.
    if (next) load();
  }

  const money = (value: number) => formatCurrency(value * rate, code);
  const points = history ?? [];
  const amount = budget.amount;
  const total = points.reduce((sum, point) => sum + point.spent, 0);
  const average = points.length ? total / points.length : 0;
  const overMonths = points.filter((point) => point.spent > amount).length;
  const highest = points.reduce<BudgetHistoryPoint | null>(
    (max, point) => (!max || point.spent > max.spent ? point : max),
    null,
  );
  const chartData = points.map((point) => ({ ...point, spent: point.spent * rate }));
  const config: ChartConfig = { spent: { label: t("spent"), color: budget.color } };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" title={t("open")} />}>
        <ChartColumn />
        <span className="sr-only">{t("open")}</span>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] w-[95vw] max-w-[95vw] gap-4 overflow-y-auto sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: budget.color }} />
            {t("title", { category: budget.categoryName })}
          </DialogTitle>
          <DialogDescription>{t("description", { amount: money(amount) })}</DialogDescription>
        </DialogHeader>

        {loading && !history ? (
          <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
            <Spinner />
            {t("loading")}
          </div>
        ) : error && !history ? (
          <div className="flex items-center gap-3 py-8">
            <p className="text-sm text-destructive">{t("error")}</p>
            <Button variant="outline" size="sm" onClick={load}>
              {tCommon("retry")}
            </Button>
          </div>
        ) : history ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={t("months")} value={String(points.length)} />
              <Stat label={t("average")} value={money(average)} tone={average > amount ? "bad" : "good"} />
              <Stat
                label={t("overMonths")}
                value={`${overMonths} / ${points.length}`}
                tone={overMonths > 0 ? "bad" : "good"}
              />
              <Stat
                label={t("highest")}
                value={highest ? `${money(highest.spent)} · ${formatEvolutionDate(highest.month, "month")}` : "—"}
              />
            </div>

            <ChartContainer config={config} className="h-[220px] w-full">
              <BarChart data={chartData} margin={{ left: 4, right: 12, top: 12 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={16}
                  tickFormatter={(value: string) => formatEvolutionDate(value, "month")}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  width={72}
                  tick={(props: React.ComponentProps<typeof BlurredYAxisTick>) => (
                    <BlurredYAxisTick {...props} currencySymbol={getCurrencySymbol(code)} />
                  )}
                />
                <ChartTooltip
                  cursor={{ fill: "var(--muted)" }}
                  content={
                    <ChartTooltipContent
                      labelFormatter={(value) => formatEvolutionDate(String(value), "month")}
                      currency={code}
                    />
                  }
                />
                {amount > 0 ? (
                  <ReferenceLine
                    y={amount * rate}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                    label={{ value: t("budgetLine"), position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                ) : null}
                <Bar dataKey="spent" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {points.map((point) => (
                    <Cell key={point.month} fill={point.spent > amount ? "var(--destructive)" : budget.color} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>

            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("month")}</TableHead>
                    <TableHead className="text-right">{t("spent")}</TableHead>
                    <TableHead className="text-right">{t("difference")}</TableHead>
                    <TableHead className="text-right">{t("used")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...points].reverse().map((point) => {
                    const diff = amount - point.spent;
                    const over = diff < 0;
                    return (
                      <TableRow key={point.month}>
                        <TableCell className="capitalize">{formatEvolutionDate(point.month, "month")}</TableCell>
                        <TableCell className="blur-sensitive text-right tabular-nums">{money(point.spent)}</TableCell>
                        <TableCell
                          className={cn(
                            "blur-sensitive text-right tabular-nums",
                            over ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          {over ? `-${money(-diff)}` : `+${money(diff)}`}
                        </TableCell>
                        <TableCell className={cn("text-right tabular-nums", over && "text-destructive")}>
                          {amount > 0 ? `${Math.round((point.spent / amount) * 100)} %` : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
