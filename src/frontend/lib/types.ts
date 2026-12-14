export type AccountType = "current" | "saving";

export interface Account {
  internalId: string;
  label: string;
  shortLabel: string;
  type: AccountType;
  iban: string;
  amount: number;
  amountCurrency: string;
  userRole: string;
  holderLabel: string;
  bankCode: string;
  agencyCode: string;
  productType: string;
  accountCreationDate: string;
  bankLabel: string | null;
  status: string | null;
  excluded: boolean;
}

export interface AccountBalancePoint {
  accountInternalId: string;
  amount: number;
  amountCurrency: string;
  capturedAt: string;
}

// First and last known balance for one account within a given DateRange -
// see getAccountBalanceChanges. Used to render the up/down indicator on
// account cards.
export interface AccountBalanceChange {
  first: number;
  last: number;
}

export interface AssignedCategory {
  id: number;
  name: string;
  color: string;
}

export interface PredictedCategory extends AssignedCategory {
  confidence: number;
}

// Fixed set of built-in features a user can wire their own categories into
// (see category_use_cases in schema.sql) - not user-editable, unlike
// category names themselves.
export type CategoryUseCase = "income_forecast" | "income_exclude" | "savings";

export interface Transaction {
  rowId: number;
  id: string;
  accountInternalId: string;
  label: string;
  bookingDateTime: string;
  valueDateTime: string | null;
  amount: number;
  amountCurrency: string;
  isAccounted: boolean;
  movementCodeType: string;
  nature: string;
  categories: AssignedCategory[];
  // Worker-computed, not-yet-resolved category suggestions
  // (src/worker/categorizer.py) - a transaction can have several at once,
  // genuinely multi-label, not "pick one". Consumed (removed from here) the
  // moment one is accepted or rejected, so this is only ever the *pending*
  // set, never a permanent record of what the AI once suggested.
  predictedCategories: PredictedCategory[];
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  color: string | null;
  effectiveColor: string;
}

export type TransactionType = "all" | "income" | "expense";

export interface TransactionFilters {
  categoryIds: number[];
  type: TransactionType;
  accountIds: string[];
  amountMin: number | null;
  amountMax: number | null;
  search: string;
}

export interface PendingTransaction {
  id: string;
  accountInternalId: string;
  label: string;
  bookingDateTime: string;
  amount: number;
  amountCurrency: string;
  nature: string;
}

export interface CategorySpendingSlice {
  name: string;
  color: string;
  amount: number;
}

export type EvolutionGranularity = "day" | "week" | "month" | "year";

export interface CategoryEvolutionSeries {
  key: string;
  label: string;
  color: string;
}

export interface CategoryEvolutionData {
  // One entry per bucket, in chronological order - `date` is the bucket's
  // start (ISO string) and every other key is a series key from `series`,
  // holding that category's total for the bucket (0 if none).
  points: Record<string, string | number>[];
  series: CategoryEvolutionSeries[];
}

export interface SankeyNodeDatum {
  name: string;
  color: string;
  /** Where the label should be anchored: "leaf" nodes sit at the deepest
   * level and would overflow the chart if labeled like the rest. */
  kind: "source" | "root" | "leaf";
}

export interface SankeyLinkDatum {
  source: number;
  target: number;
  value: number;
}

export interface SankeyData {
  nodes: SankeyNodeDatum[];
  links: SankeyLinkDatum[];
}

export interface Asset {
  id: number;
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface AssetValuePoint {
  assetId: number;
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export type SavingsGoalPeriod = "once" | "monthly" | "yearly";

// "manual": value comes from manual snapshots in savings_goal_values (period
// is always "once"). "category": a recurring target against categoryId
// (period is "monthly"/"yearly"). "account": tied to accountInternalId's
// current balance, a level rather than a flow, so period is always "once".
export type SavingsGoalSource = "manual" | "category" | "account";

export interface SavingsGoal {
  id: number;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  notes: string | null;
  period: SavingsGoalPeriod;
  source: SavingsGoalSource;
  // Only set when source is "category" - the category whose categorized
  // transactions (this one plus descendants) count toward the current
  // period's progress.
  categoryId: number | null;
  categoryName: string | null;
  // "account": the accounts whose summed current balance is this goal's
  // progress (at least one). "category": the accounts whose transactions
  // count - empty means all of them. Always empty for "manual".
  accountInternalIds: string[];
  // The linked accounts' labels, comma-separated - null when there are none.
  accountLabel: string | null;
  // "manual": latest manual snapshot from savings_goal_values.
  // "category": live-computed total for the current period - never stored.
  // "account": that account's current balance - never stored.
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface SavingsGoalValuePoint {
  savingsGoalId: number;
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface Debt {
  id: number;
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface DebtValuePoint {
  debtId: number;
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface CashValuePoint {
  value: number;
  valueCurrency: string;
  valuedAt: string;
}

export interface Budget {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  // User-picked override ("#rrggbb"), null when following the category.
  customColor: string | null;
  // What to render: customColor ?? categoryColor.
  color: string;
  amount: number;
  spent: number;
}

export interface IncomePrediction {
  periodMonth: string;
  predictedAmount: number;
  actualSoFar: number;
  expectedSoFar: number;
}

// One month's worth of spend for a budgeted category (and its
// descendants) - see getBudgetHistory. `month` is that month's first day
// (ISO string).
export interface BudgetHistoryPoint {
  month: string;
  spent: number;
}

// Average monthly spend for one budgeted category - "overall" since the
// earliest transaction on record, "period" within the currently selected
// date range (both normalized to a per-month figure) - see
// getBudgetAverageSpend. Lets a budget's configured amount be compared
// against what's actually typical, not just this month's snapshot.
export interface BudgetAverageSpend {
  overall: number;
  period: number;
}

export type RecurringCadence = "weekly" | "monthly" | "quarterly" | "yearly";

// A detected recurring charge (subscription-like) - see
// lib/recurring.ts's detectRecurringSeries. `labelKey` is the normalized
// grouping key, stable across occurrences, used to dismiss a false
// positive via ignoreRecurringTransaction.
export interface RecurringSeries {
  accountInternalId: string;
  accountLabel: string;
  labelKey: string;
  displayLabel: string;
  categoryName: string | null;
  categoryColor: string | null;
  amount: number;
  monthlyEquivalent: number;
  cadence: RecurringCadence;
  occurrences: number;
  lastDate: string;
  nextExpectedDate: string;
}

export type AlertType = "budgetExceeded" | "lowBalance" | "unusualSpending";

// A single in-app alert surfaced in the header bell - see
// lib/alerts.ts's getActiveAlerts. Recomputed live on every page load,
// never persisted.
export interface Alert {
  type: AlertType;
  // Stable identity for this *kind* of alert (e.g. "spending:cat-12"), used
  // to dismiss it - see dismissAlert/dismissed_alerts. Distinct from
  // `title`/`description`, which vary run to run (amounts, current month).
  key: string;
  severity: "warning" | "critical";
  title: string;
  description: string;
  href: string;
}

export interface DismissedAlert {
  key: string;
  label: string;
}

// A recurring series the user dismissed as a false positive - see
// ignoreRecurringTransaction/getIgnoredRecurringSeries. `label` is a
// snapshot of the series' display label at dismiss time, since a
// dismissed series is (by definition) no longer returned by detection.
export interface IgnoredRecurringSeries {
  accountInternalId: string;
  labelKey: string;
  label: string;
}

// One month's income/expenses within an annual report - see
// getMonthlyIncomeExpense. Same income_forecast/savings-category filtering
// as getIncomeAndSavingsTotals and the savings-excluded expense total, just
// broken out per month instead of summed over the whole range.
export interface MonthlyReportPoint {
  month: string;
  income: number;
  expenses: number;
}

export interface PeriodComparison {
  current: number;
  previous: number;
}

export interface DateRange {
  from: Date | null;
  to: Date | null;
}

export interface SyncStatus {
  id: number;
  status: "pending" | "running" | "success" | "error";
  error: string | null;
  requestedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

// One signed-in device - see lib/sessions.ts. browser/os/deviceType are
// derived from the user agent captured at sign-in, purely so the user can
// tell their devices apart in Account -> Security.
export interface UserSession {
  id: string;
  current: boolean;
  // Whether the current session is allowed to sign this one out - see
  // CAN_REVOKE in lib/sessions.ts.
  revocable: boolean;
  browser: string | null;
  os: string | null;
  deviceType: "mobile" | "tablet" | "desktop";
  ip: string | null;
  durationSeconds: number;
  createdAt: string;
  lastSeenAt: string;
}

// Raw per-entity value snapshots behind the evolution charts - see
// getValueSnapshots and lib/daily-series.ts.
export interface ValueSnapshots {
  accounts: import("./daily-series").Snapshot[];
  assets: import("./daily-series").Snapshot[];
  debts: import("./daily-series").Snapshot[];
  cash: import("./daily-series").Snapshot[];
  vouchers: import("./daily-series").Snapshot[];
}
