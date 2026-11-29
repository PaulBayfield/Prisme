import { getTranslations } from "next-intl/server";
import { Banknote, Scale, TrendingDown } from "lucide-react";

import { AddCashValueDialog } from "@/components/add-cash-value-dialog";
import { AddVoucherValueDialog } from "@/components/add-voucher-value-dialog";
import { CreateDebtDialog } from "@/components/create-debt-dialog";
import { DebtCard } from "@/components/debt-card";
import { DualEvolutionChart } from "@/components/dual-evolution-chart";
import { KpiCard } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDateRangeFromCookies } from "@/lib/date-range";
import {
  getCashOnHand,
  getCurrentUserId,
  getDebts,
  getTotalDebtsValue,
  getTotals,
  getTreasuryEvolution,
  getVoucherOnHand,
} from "@/lib/data";
import { getDisplayCurrency } from "@/lib/display-currency";
import { formatCurrency, formatDate } from "@/lib/format";

export default async function CashDebtsPage() {
  const userId = await getCurrentUserId();
  const range = await getDateRangeFromCookies();
  const { code, rate } = await getDisplayCurrency();
  const t = await getTranslations("cashDebts");
  const [accountTotals, cashOnHand, voucherOnHand, debts, totalDebts, evolution] = await Promise.all([
    getTotals(userId),
    getCashOnHand(userId),
    getVoucherOnHand(userId),
    getDebts(userId),
    getTotalDebtsValue(userId),
    getTreasuryEvolution(userId, range),
  ]);

  const cashValue = cashOnHand?.value ?? 0;
  const cashCurrency = cashOnHand?.valueCurrency ?? "EUR";
  const voucherValue = voucherOnHand?.value ?? 0;
  const voucherCurrency = voucherOnHand?.valueCurrency ?? "EUR";
  const treasury = accountTotals.total + cashValue + voucherValue;
  const net = treasury - totalDebts;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <CreateDebtDialog />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard label={t("treasury")} value={formatCurrency(treasury * rate, code)} icon={Banknote} />
        <KpiCard label={t("debts")} value={formatCurrency(totalDebts * rate, code)} icon={TrendingDown} />
        <KpiCard label={t("net")} value={formatCurrency(net * rate, code)} icon={Scale} />
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t("cashOnHand")}</CardTitle>
            <AddCashValueDialog currentValue={cashValue} currency={cashCurrency} />
          </CardHeader>
          <CardContent>
            <div className="blur-sensitive text-2xl font-semibold tabular-nums">
              {formatCurrency(cashValue * rate, code)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {cashOnHand ? t("updatedOn", { date: formatDate(cashOnHand.valuedAt) }) : t("neverUpdated")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t("vouchers")}</CardTitle>
            <AddVoucherValueDialog currentValue={voucherValue} currency={voucherCurrency} />
          </CardHeader>
          <CardContent>
            <div className="blur-sensitive text-2xl font-semibold tabular-nums">
              {formatCurrency(voucherValue * rate, code)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {voucherOnHand ? t("updatedOn", { date: formatDate(voucherOnHand.valuedAt) }) : t("neverUpdated")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("evolutionTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <DualEvolutionChart
            data={evolution}
            series={[
              { key: "cash", label: t("cash"), color: "var(--chart-2)" },
              { key: "voucher", label: t("vouchers"), color: "var(--chart-3)" },
              { key: "debt", label: t("debts"), color: "var(--destructive)" },
            ]}
          />
        </CardContent>
      </Card>

      {debts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed py-12 text-center">
          <p className="text-sm font-medium">{t("empty")}</p>
          <p className="text-xs text-muted-foreground">{t("emptyHint")}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {debts.map((debt) => (
            <DebtCard key={debt.id} debt={debt} />
          ))}
        </div>
      )}
    </div>
  );
}
