"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";

import { BlurredYAxisTick } from "@/components/balance-chart";
import { useDisplayCurrency } from "@/components/display-currency-provider";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getCurrencySymbol } from "@/lib/format";

export interface GoalPeriodPoint {
  key: string;
  // Short axis label ("nov." / "2025") and full label ("novembre 2026").
  shortLabel: string;
  label: string;
  value: number;
}

// Navigates to ?period=<key>, keeping the rest of the URL - the goal detail
// page is a server component, so the selected period lives in the URL.
function usePeriodNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function select(key: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("period", key);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return { select, isPending };
}

export function GoalPeriodSelect({
  periods,
  selectedKey,
  label,
}: {
  periods: { key: string; label: string }[];
  selectedKey: string;
  label: string;
}) {
  const { select, isPending } = usePeriodNavigation();
  // Most recent first - that's the one people usually want.
  const items = [...periods].reverse().map((period) => ({ value: period.key, label: period.label }));

  return (
    <Select items={items} value={selectedKey} onValueChange={(next) => next && select(next)}>
      <SelectTrigger className="w-full sm:w-56" aria-label={label} disabled={isPending}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function GoalPeriodHistoryChart({
  data,
  target,
  selectedKey,
  label,
}: {
  data: GoalPeriodPoint[];
  // Goal amount in EUR, like `data` - drawn as a dashed line.
  target: number;
  selectedKey: string;
  label: string;
}) {
  const { code, rate } = useDisplayCurrency();
  const { select } = usePeriodNavigation();
  const symbol = getCurrencySymbol(code);
  const convertedTarget = target * rate;
  const convertedData = data.map((point) => ({ ...point, value: point.value * rate }));
  const config: ChartConfig = { value: { label, color: "var(--chart-1)" } };

  return (
    <ChartContainer config={config} className="h-[220px] w-full">
      <BarChart data={convertedData} margin={{ left: 4, right: 12, top: 12 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="shortLabel" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={72}
          domain={[0, (dataMax: number) => Math.max(dataMax, convertedTarget)]}
          tick={(props: React.ComponentProps<typeof BlurredYAxisTick>) => (
            <BlurredYAxisTick {...props} currencySymbol={symbol} />
          )}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => String(payload?.[0]?.payload?.label ?? "")}
              currency={code}
            />
          }
        />
        <ReferenceLine y={convertedTarget} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
        <Bar
          dataKey="value"
          radius={[4, 4, 0, 0]}
          className="cursor-pointer"
          onClick={(entry: { payload?: GoalPeriodPoint }) => entry.payload && select(entry.payload.key)}
        >
          {convertedData.map((point) => (
            <Cell
              key={point.key}
              fill={point.value >= convertedTarget ? "var(--positive)" : "var(--color-value)"}
              fillOpacity={point.key === selectedKey ? 1 : 0.45}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
