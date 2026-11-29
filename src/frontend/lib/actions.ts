"use server";

import * as demo from "./demo/actions";
import { isDemoMode } from "./env";
import * as real from "./actions.real";
import { getBudgetHistory, getCurrentUserId, getEarliestTransactionYear } from "./data";
import type { BudgetHistoryPoint, CategoryUseCase, TransactionFilters, UserSession } from "./types";

// Selects between the real (Postgres-backed) and demo (in-memory fixture)
// implementations based on DEMO_MODE - mirrors lib/data.ts.

export async function createCategory(input: { name: string; color: string | null; parentId: number | null }): Promise<void> {
  return isDemoMode ? demo.createCategory(input) : real.createCategory(input);
}

export async function deleteCategory(categoryId: number): Promise<void> {
  return isDemoMode ? demo.deleteCategory(categoryId) : real.deleteCategory(categoryId);
}

export async function updateCategory(
  categoryId: number,
  input: { name: string; color: string | null },
): Promise<void> {
  return isDemoMode ? demo.updateCategory(categoryId, input) : real.updateCategory(categoryId, input);
}

export async function addTransactionCategory(rowId: number, categoryId: number): Promise<void> {
  return isDemoMode ? demo.addTransactionCategory(rowId, categoryId) : real.addTransactionCategory(rowId, categoryId);
}

export async function removeTransactionCategory(rowId: number, categoryId: number): Promise<void> {
  return isDemoMode
    ? demo.removeTransactionCategory(rowId, categoryId)
    : real.removeTransactionCategory(rowId, categoryId);
}

export async function addCategoryUseCase(useCase: CategoryUseCase, categoryId: number): Promise<void> {
  return isDemoMode ? demo.addCategoryUseCase(useCase, categoryId) : real.addCategoryUseCase(useCase, categoryId);
}

export async function removeCategoryUseCase(useCase: CategoryUseCase, categoryId: number): Promise<void> {
  return isDemoMode
    ? demo.removeCategoryUseCase(useCase, categoryId)
    : real.removeCategoryUseCase(useCase, categoryId);
}

export async function setAccountExcluded(accountInternalId: string, excluded: boolean): Promise<void> {
  return isDemoMode
    ? demo.setAccountExcluded(accountInternalId, excluded)
    : real.setAccountExcluded(accountInternalId, excluded);
}

export async function acceptPredictedCategory(rowId: number, categoryId: number): Promise<void> {
  return isDemoMode
    ? demo.acceptPredictedCategory(rowId, categoryId)
    : real.acceptPredictedCategory(rowId, categoryId);
}

export async function rejectPredictedCategory(rowId: number, categoryId: number): Promise<void> {
  return isDemoMode
    ? demo.rejectPredictedCategory(rowId, categoryId)
    : real.rejectPredictedCategory(rowId, categoryId);
}

export async function createAsset(input: {
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
}): Promise<number> {
  return isDemoMode ? demo.createAsset(input) : real.createAsset(input);
}

export async function updateAssetDetails(
  assetId: number,
  input: { name: string; type: string; notes: string | null },
): Promise<void> {
  return isDemoMode ? demo.updateAssetDetails(assetId, input) : real.updateAssetDetails(assetId, input);
}

export async function addAssetValue(assetId: number, value: number, valueCurrency: string): Promise<void> {
  return isDemoMode ? demo.addAssetValue(assetId, value, valueCurrency) : real.addAssetValue(assetId, value, valueCurrency);
}

export async function deleteAsset(assetId: number): Promise<void> {
  return isDemoMode ? demo.deleteAsset(assetId) : real.deleteAsset(assetId);
}

export async function createSavingsGoal(input: {
  name: string;
  targetAmount: number;
  targetDate: string | null;
  notes: string | null;
  source: string;
  period: string;
  categoryId: number | null;
  accountInternalId: string | null;
  value: number;
  valueCurrency: string;
}): Promise<number> {
  return isDemoMode ? demo.createSavingsGoal(input) : real.createSavingsGoal(input);
}

export async function updateSavingsGoalDetails(
  goalId: number,
  input: {
    name: string;
    targetAmount: number;
    targetDate: string | null;
    notes: string | null;
    source: string;
    period: string;
    categoryId: number | null;
    accountInternalId: string | null;
  },
): Promise<void> {
  return isDemoMode ? demo.updateSavingsGoalDetails(goalId, input) : real.updateSavingsGoalDetails(goalId, input);
}

export async function addSavingsGoalValue(goalId: number, value: number, valueCurrency: string): Promise<void> {
  return isDemoMode
    ? demo.addSavingsGoalValue(goalId, value, valueCurrency)
    : real.addSavingsGoalValue(goalId, value, valueCurrency);
}

export async function deleteSavingsGoal(goalId: number): Promise<void> {
  return isDemoMode ? demo.deleteSavingsGoal(goalId) : real.deleteSavingsGoal(goalId);
}

export async function createDebt(input: {
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
}): Promise<number> {
  return isDemoMode ? demo.createDebt(input) : real.createDebt(input);
}

export async function updateDebtDetails(
  debtId: number,
  input: { name: string; type: string; notes: string | null },
): Promise<void> {
  return isDemoMode ? demo.updateDebtDetails(debtId, input) : real.updateDebtDetails(debtId, input);
}

export async function addDebtValue(debtId: number, value: number, valueCurrency: string): Promise<void> {
  return isDemoMode ? demo.addDebtValue(debtId, value, valueCurrency) : real.addDebtValue(debtId, value, valueCurrency);
}

export async function deleteDebt(debtId: number): Promise<void> {
  return isDemoMode ? demo.deleteDebt(debtId) : real.deleteDebt(debtId);
}

export async function setCashOnHand(value: number, valueCurrency: string): Promise<void> {
  return isDemoMode ? demo.setCashOnHand(value, valueCurrency) : real.setCashOnHand(value, valueCurrency);
}

export async function setVoucherOnHand(value: number, valueCurrency: string): Promise<void> {
  return isDemoMode ? demo.setVoucherOnHand(value, valueCurrency) : real.setVoucherOnHand(value, valueCurrency);
}

export async function setBudget(categoryId: number, amount: number, color?: string | null): Promise<void> {
  return isDemoMode ? demo.setBudget(categoryId, amount, color) : real.setBudget(categoryId, amount, color);
}

export async function deleteBudget(budgetId: number): Promise<void> {
  return isDemoMode ? demo.deleteBudget(budgetId) : real.deleteBudget(budgetId);
}

export async function ignoreRecurringTransaction(
  accountInternalId: string,
  labelKey: string,
  label: string,
): Promise<void> {
  return isDemoMode
    ? demo.ignoreRecurringTransaction(accountInternalId, labelKey, label)
    : real.ignoreRecurringTransaction(accountInternalId, labelKey, label);
}

export async function unignoreRecurringTransaction(accountInternalId: string, labelKey: string): Promise<void> {
  return isDemoMode
    ? demo.unignoreRecurringTransaction(accountInternalId, labelKey)
    : real.unignoreRecurringTransaction(accountInternalId, labelKey);
}

export async function dismissAlert(key: string, label: string): Promise<void> {
  return isDemoMode ? demo.dismissAlert(key, label) : real.dismissAlert(key, label);
}

export async function undismissAlert(key: string): Promise<void> {
  return isDemoMode ? demo.undismissAlert(key) : real.undismissAlert(key);
}

export async function setDateRangeCookie(
  value: { preset: string } | { from: string; to: string } | null,
): Promise<void> {
  return isDemoMode ? demo.setDateRangeCookie(value) : real.setDateRangeCookie(value);
}

export async function setTransactionFiltersCookie(filters: TransactionFilters): Promise<void> {
  return isDemoMode ? demo.setTransactionFiltersCookie(filters) : real.setTransactionFiltersCookie(filters);
}

export async function setDisplayCurrencyCookie(code: string): Promise<void> {
  return isDemoMode ? demo.setDisplayCurrencyCookie(code) : real.setDisplayCurrencyCookie(code);
}

export async function setLowBalanceThresholdCookie(amount: number): Promise<void> {
  return isDemoMode
    ? demo.setLowBalanceThresholdCookie(amount)
    : real.setLowBalanceThresholdCookie(amount);
}

export async function setLocaleCookie(locale: string): Promise<void> {
  return isDemoMode ? demo.setLocaleCookie(locale) : real.setLocaleCookie(locale);
}

export async function createCredentialExchangeRequest(): Promise<{ passphrase: string; expiresAt: string }> {
  return isDemoMode ? demo.createCredentialExchangeRequest() : real.createCredentialExchangeRequest();
}

export async function submitCredentialPayload(payload: string): Promise<void> {
  return isDemoMode ? demo.submitCredentialPayload(payload) : real.submitCredentialPayload(payload);
}

export async function completeOnboarding(): Promise<void> {
  return isDemoMode ? demo.completeOnboarding() : real.completeOnboarding();
}

export async function deleteAccount(): Promise<void> {
  return isDemoMode ? demo.deleteAccount() : real.deleteAccount();
}

export async function requestSync(): Promise<void> {
  return isDemoMode ? demo.requestSync() : real.requestSync();
}

export async function getSessions(): Promise<UserSession[]> {
  return isDemoMode ? demo.getSessions() : real.getSessions();
}

export async function revokeSession(sessionId: string): Promise<void> {
  return isDemoMode ? demo.revokeSession(sessionId) : real.revokeSession(sessionId);
}

export async function revokeOtherSessions(): Promise<void> {
  return isDemoMode ? demo.revokeOtherSessions() : real.revokeOtherSessions();
}

export async function setSessionDuration(seconds: number): Promise<void> {
  return isDemoMode ? demo.setSessionDuration(seconds) : real.setSessionDuration(seconds);
}

// Every month of spending for one budget's category (and its subcategories),
// from the first month with any transaction on record to this month - loaded
// on demand by the budget history dialog (components/budget-history-dialog.tsx)
// rather than shipped with the budgets page, which only needs the last 6.
export async function loadBudgetHistory(categoryId: number): Promise<BudgetHistoryPoint[]> {
  if (!Number.isInteger(categoryId) || categoryId <= 0) throw new Error("Invalid category");
  const userId = await getCurrentUserId();
  const earliestYear = await getEarliestTransactionYear(userId);
  const now = new Date();
  const monthsBack = earliestYear ? Math.max(1, (now.getFullYear() - earliestYear) * 12 + now.getMonth() + 1) : 6;
  const history = await getBudgetHistory(userId, monthsBack);
  const points = history[categoryId] ?? [];
  // Starts at January of the first year with data - drop the empty months
  // before this category's first spend.
  const first = points.findIndex((point) => point.spent > 0);
  return first === -1 ? points.slice(-1) : points.slice(first);
}
