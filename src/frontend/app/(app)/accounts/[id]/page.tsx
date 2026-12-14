import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Calendar, Vault, Wallet } from "lucide-react";

import { BalanceChart } from "@/components/balance-chart";
import { BalanceTrend } from "@/components/balance-trend";
import { KpiCard } from "@/components/kpi-card";
import { TransactionsTable } from "@/components/transactions-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDateRangeFromCookies, rangeIncludesToday } from "@/lib/date-range";
import {
  getAccountBalanceChanges,
  getAccountById,
  getAccounts,
  getBalanceHistory,
  getCategories,
  getCurrentUserId,
  getPendingTransactions,
  getTransactions,
} from "@/lib/data";
import { getDisplayCurrency } from "@/lib/display-currency";
import { formatCurrency, formatDate } from "@/lib/format";
import { getTransactionFiltersFromCookies } from "@/lib/transaction-filters";

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const userId = await getCurrentUserId();
  const account = await getAccountById(userId, id);

  if (!account) {
    notFound();
  }

  const range = await getDateRangeFromCookies();
  const includesToday = rangeIncludesToday(range);
  const filters = await getTransactionFiltersFromCookies();
  // The page is already scoped to this one account, so the account portion
  // of the global filter would otherwise either be a no-op or - if the user
  // picked a *different* account in the filter panel - hide everything here
  // with no obvious explanation. Drop it; every other filter still applies.
  const accountScopedFilters = { ...filters, accountIds: [] };
  const { code, rate } = await getDisplayCurrency();
  const t = await getTranslations("accounts");
  const tAccountCard = await getTranslations("accountCard");

  const [accounts, balanceHistory, balanceChanges, transactions, pending, categories] = await Promise.all([
    getAccounts(userId),
    getBalanceHistory(account.internalId, range),
    getAccountBalanceChanges(userId, range),
    getTransactions(userId, account.internalId, range, accountScopedFilters),
    includesToday
      ? getPendingTransactions(userId, account.internalId, accountScopedFilters)
      : Promise.resolve([]),
    getCategories(userId),
  ]);
  const balanceChange = balanceChanges[account.internalId];

  const Icon = account.type === "saving" ? Vault : Wallet;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Button
        variant="ghost"
        size="sm"
        className="w-fit"
        nativeButton={false}
        render={<Link href="/accounts" />}
      >
        <ArrowLeft className="size-4" />
        {t("back")}
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{account.label}</h2>
            <p className="blur-sensitive text-sm text-muted-foreground">{account.iban}</p>
          </div>
        </div>
        <Badge variant="secondary" className="w-fit capitalize">
          {account.type === "saving" ? tAccountCard("savingsType") : tAccountCard("currentType")}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <KpiCard
          label={t("currentBalance")}
          value={formatCurrency(account.amount * rate, code)}
          icon={Icon}
          trend={balanceChange ? <BalanceTrend first={balanceChange.first} last={balanceChange.last} /> : undefined}
        />
        <KpiCard label={t("openedOn")} value={formatDate(account.accountCreationDate)} icon={Calendar} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("balanceEvolution")}</CardTitle>
        </CardHeader>
        <CardContent>
          <BalanceChart
            data={balanceHistory.map((point) => ({ date: point.capturedAt, balance: point.amount }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("transactions")}</CardTitle>
        </CardHeader>
        <CardContent>
          <TransactionsTable
            transactions={transactions}
            pending={pending}
            accounts={accounts}
            categories={categories}
            showAccount={false}
          />
        </CardContent>
      </Card>
    </div>
  );
}
