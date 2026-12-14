"use server";

import crypto from "node:crypto";

import CryptoJS from "crypto-js";
import LZString from "lz-string";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { PoolClient } from "pg";

import { ASSET_TYPES } from "./asset-types";
import { getCurrentSessionId, getCurrentUserId, getHasLclCredentials } from "./data.real";
import { encodeDateRangeCookieValue, RANGE_COOKIE_NAME } from "./date-range";
import { DEBT_TYPES } from "./debt-types";
import { pool } from "./db";
import { DISPLAY_CURRENCY_COOKIE } from "./display-currency";
import { isLocalePreference, LOCALE_COOKIE } from "../i18n/request";
import { LOW_BALANCE_THRESHOLD_COOKIE } from "./low-balance-threshold";
import { serverError } from "./server-error";
import { isSessionDuration, SESSION_DURATION_COOKIE } from "./session-duration";
import * as sessions from "./sessions";
import { FILTERS_COOKIE_NAME } from "./transaction-filters";
import type { CategoryUseCase, TransactionFilters, UserSession } from "./types";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ASSET_TYPE_VALUES = new Set(ASSET_TYPES.map((type) => type.value));
const DEBT_TYPE_VALUES = new Set(DEBT_TYPES.map((type) => type.value));
const CATEGORY_USE_CASE_VALUES = new Set<CategoryUseCase>(["income_forecast", "income_exclude", "savings"]);

export async function createCategory(input: {
  name: string;
  color: string | null;
  parentId: number | null;
}): Promise<void> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("categoryNameRequired");
  }
  if (input.color && !HEX_COLOR_RE.test(input.color)) {
    throw await serverError("invalidColor");
  }

  if (input.parentId !== null) {
    const { rows } = await pool.query("SELECT 1 FROM categories WHERE id = $1 AND user_id = $2", [
      input.parentId,
      userId,
    ]);
    if (rows.length === 0) {
      throw await serverError("invalidParentCategory");
    }
  }

  // Any category can have its own color; a sub-category created without one
  // (null) inherits its parent's (effective_color in getCategories).
  const color = input.color;

  try {
    await pool.query("INSERT INTO categories (user_id, parent_id, name, color) VALUES ($1, $2, $3, $4)", [
      userId,
      input.parentId,
      name,
      color,
    ]);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      throw await serverError("duplicateCategoryName");
    }
    throw error;
  }
  revalidatePath("/", "layout");
}

export async function deleteCategory(categoryId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM categories WHERE id = $1 AND user_id = $2", [categoryId, userId]);
  revalidatePath("/", "layout");
}

export async function updateCategory(
  categoryId: number,
  input: { name: string; color: string | null },
): Promise<void> {
  const userId = await getCurrentUserId();
  const trimmed = input.name.trim();
  if (!trimmed) {
    throw await serverError("categoryNameRequired");
  }
  if (input.color && !HEX_COLOR_RE.test(input.color)) {
    throw await serverError("invalidColor");
  }

  try {
    // Any category's color can be changed. For a sub-category, null means
    // "same as the parent" (effective_color falls back up the tree); a root
    // category always keeps a color, so null leaves its current one.
    const { rowCount } = await pool.query(
      `UPDATE categories
       SET name = $1,
           color = CASE WHEN parent_id IS NULL THEN COALESCE($2, color) ELSE $2 END,
           updated_at = now()
       WHERE id = $3 AND user_id = $4`,
      [trimmed, input.color, categoryId, userId],
    );
    if (rowCount === 0) {
      throw await serverError("invalidCategory");
    }
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      throw await serverError("duplicateCategoryName");
    }
    throw error;
  }
  revalidatePath("/", "layout");
}

async function assertOwnsTransactionAndCategory(
  userId: number,
  rowId: number,
  categoryId: number,
): Promise<void> {
  const { rows } = await pool.query(
    `SELECT
       EXISTS(
         SELECT 1 FROM transactions t
         JOIN account_users au ON au.account_internal_id = t.account_internal_id
         WHERE t.row_id = $1 AND au.user_id = $2
       ) AS owns_transaction,
       EXISTS(SELECT 1 FROM categories WHERE id = $3 AND user_id = $2) AS owns_category`,
    [rowId, userId, categoryId],
  );
  if (!rows[0].owns_transaction || !rows[0].owns_category) {
    throw await serverError("invalidTransactionOrCategory");
  }
}

export async function addTransactionCategory(rowId: number, categoryId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await assertOwnsTransactionAndCategory(userId, rowId, categoryId);

  await pool.query(
    "INSERT INTO transaction_categories (transaction_row_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [rowId, categoryId],
  );
  // The transaction now has a real category, so any AI suggestions still
  // pending for it (whether this one or others) are moot - the worker would
  // never re-predict for it again anyway now that it's no longer blank, so
  // clear them now rather than leave them stale until rejected by hand.
  await pool.query("DELETE FROM transaction_category_predictions WHERE transaction_row_id = $1", [rowId]);
  revalidatePath("/", "layout");
}

export async function removeTransactionCategory(rowId: number, categoryId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await assertOwnsTransactionAndCategory(userId, rowId, categoryId);

  await pool.query("DELETE FROM transaction_categories WHERE transaction_row_id = $1 AND category_id = $2", [
    rowId,
    categoryId,
  ]);
  revalidatePath("/", "layout");
}

async function assertOwnsCategory(userId: number, categoryId: number): Promise<void> {
  const { rows } = await pool.query("SELECT 1 FROM categories WHERE id = $1 AND user_id = $2", [
    categoryId,
    userId,
  ]);
  if (rows.length === 0) {
    throw await serverError("invalidCategory");
  }
}

export async function addCategoryUseCase(useCase: CategoryUseCase, categoryId: number): Promise<void> {
  if (!CATEGORY_USE_CASE_VALUES.has(useCase)) {
    throw await serverError("invalidUseCase");
  }
  const userId = await getCurrentUserId();
  await assertOwnsCategory(userId, categoryId);

  await pool.query(
    "INSERT INTO category_use_cases (user_id, use_case, category_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
    [userId, useCase, categoryId],
  );
  revalidatePath("/", "layout");
}

export async function removeCategoryUseCase(useCase: CategoryUseCase, categoryId: number): Promise<void> {
  if (!CATEGORY_USE_CASE_VALUES.has(useCase)) {
    throw await serverError("invalidUseCase");
  }
  const userId = await getCurrentUserId();

  await pool.query("DELETE FROM category_use_cases WHERE user_id = $1 AND use_case = $2 AND category_id = $3", [
    userId,
    useCase,
    categoryId,
  ]);
  revalidatePath("/", "layout");
}

export async function setAccountExcluded(accountInternalId: string, excluded: boolean): Promise<void> {
  const userId = await getCurrentUserId();

  const { rowCount } = await pool.query(
    "UPDATE account_users SET excluded = $1, updated_at = now() WHERE account_internal_id = $2 AND user_id = $3",
    [excluded, accountInternalId, userId],
  );
  if (rowCount === 0) {
    throw await serverError("invalidAccount");
  }
  revalidatePath("/", "layout");
}

// Accepting just assigns the suggested category like any other (see
// addTransactionCategory) and consumes the suggestion - transaction_category_
// predictions only ever holds *pending* suggestions, not a permanent record
// of what the AI once said (see schema.sql).
export async function acceptPredictedCategory(rowId: number, categoryId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await assertOwnsTransactionAndCategory(userId, rowId, categoryId);

  await pool.query(
    "INSERT INTO transaction_categories (transaction_row_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [rowId, categoryId],
  );
  await pool.query(
    "DELETE FROM transaction_category_predictions WHERE transaction_row_id = $1 AND category_id = $2",
    [rowId, categoryId],
  );
  revalidatePath("/", "layout");
}

export async function rejectPredictedCategory(rowId: number, categoryId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await assertOwnsTransactionAndCategory(userId, rowId, categoryId);

  await pool.query(
    "DELETE FROM transaction_category_predictions WHERE transaction_row_id = $1 AND category_id = $2",
    [rowId, categoryId],
  );
  revalidatePath("/", "layout");
}

export async function createAsset(input: {
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
}): Promise<number> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!ASSET_TYPE_VALUES.has(input.type)) {
    throw await serverError("invalidType");
  }
  if (!Number.isFinite(input.value) || input.value < 0) {
    throw await serverError("invalidValue");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO assets (user_id, name, type, notes) VALUES ($1, $2, $3, $4) RETURNING id",
      [userId, name, input.type, input.notes?.trim() || null],
    );
    const assetId = rows[0].id;
    await client.query(
      "INSERT INTO asset_values (asset_id, value, value_currency) VALUES ($1, $2, $3)",
      [assetId, input.value, input.valueCurrency],
    );
    await client.query("COMMIT");
    revalidatePath("/", "layout");
    return Number(assetId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateAssetDetails(
  assetId: number,
  input: { name: string; type: string; notes: string | null },
): Promise<void> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!ASSET_TYPE_VALUES.has(input.type)) {
    throw await serverError("invalidType");
  }

  const { rowCount } = await pool.query(
    "UPDATE assets SET name = $1, type = $2, notes = $3, updated_at = now() WHERE id = $4 AND user_id = $5",
    [name, input.type, input.notes?.trim() || null, assetId, userId],
  );
  if (rowCount === 0) {
    throw await serverError("invalidAsset");
  }
  revalidatePath("/", "layout");
}

export async function addAssetValue(assetId: number, value: number, valueCurrency: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(value) || value < 0) {
    throw await serverError("invalidValue");
  }

  const { rows } = await pool.query("SELECT 1 FROM assets WHERE id = $1 AND user_id = $2", [
    assetId,
    userId,
  ]);
  if (rows.length === 0) {
    throw await serverError("invalidAsset");
  }

  await pool.query("INSERT INTO asset_values (asset_id, value, value_currency) VALUES ($1, $2, $3)", [
    assetId,
    value,
    valueCurrency,
  ]);
  revalidatePath("/", "layout");
}

export async function deleteAsset(assetId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM assets WHERE id = $1 AND user_id = $2", [assetId, userId]);
  revalidatePath("/", "layout");
}

const SAVINGS_GOAL_SOURCES = new Set(["manual", "category", "account"]);

interface ResolvedSavingsGoalSource {
  period: "once" | "monthly" | "yearly";
  categoryId: number | null;
  accountInternalIds: string[];
}

async function assertOwnsAccounts(userId: number, accountInternalIds: string[]): Promise<void> {
  if (accountInternalIds.length === 0) return;
  const { rows } = await pool.query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM account_users WHERE account_internal_id = ANY($1::text[]) AND user_id = $2",
    [accountInternalIds, userId],
  );
  if (Number(rows[0]?.count ?? 0) !== accountInternalIds.length) {
    throw await serverError("invalidAccount");
  }
}

// Replaces a goal's linked accounts with `accountInternalIds` - run inside
// the caller's transaction so the goal and its accounts change together.
async function replaceSavingsGoalAccounts(
  client: PoolClient,
  goalId: number | string,
  accountInternalIds: string[],
): Promise<void> {
  await client.query("DELETE FROM savings_goal_accounts WHERE savings_goal_id = $1", [goalId]);
  if (accountInternalIds.length > 0) {
    await client.query(
      `INSERT INTO savings_goal_accounts (savings_goal_id, account_internal_id)
       SELECT $1, UNNEST($2::text[])`,
      [goalId, accountInternalIds],
    );
  }
}

// Each source implies (and overrides) its own period. "category" and
// "account" aren't mutually exclusive the way they used to be - a category
// goal can optionally also be scoped to some accounts (e.g. "Restaurants
// spend, monthly, on accounts A and B"), accountInternalIds just narrows
// which accounts' transactions count (none = all). Only "account" *on its
// own* (no category) means something different: tracking those accounts'
// summed balance directly (a level, not a flow), which is why it forces
// period back to "once".
async function resolveSavingsGoalSource(
  userId: number,
  source: string,
  period: string,
  categoryId: number | null,
  rawAccountInternalIds: string[],
): Promise<ResolvedSavingsGoalSource> {
  const accountInternalIds = Array.from(new Set(rawAccountInternalIds));
  if (!SAVINGS_GOAL_SOURCES.has(source)) {
    throw await serverError("invalidTrackingType");
  }

  if (source === "manual") {
    return { period: "once", categoryId: null, accountInternalIds: [] };
  }

  if (source === "category") {
    if (period !== "monthly" && period !== "yearly") {
      throw await serverError("invalidPeriod");
    }
    if (categoryId === null) {
      throw await serverError("categoryRequiredForRecurring");
    }
    const { rows } = await pool.query("SELECT 1 FROM categories WHERE id = $1 AND user_id = $2", [
      categoryId,
      userId,
    ]);
    if (rows.length === 0) {
      throw await serverError("invalidCategory");
    }
    await assertOwnsAccounts(userId, accountInternalIds);
    return { period, categoryId, accountInternalIds };
  }

  // source === "account"
  if (accountInternalIds.length === 0) {
    throw await serverError("accountRequiredForGoal");
  }
  await assertOwnsAccounts(userId, accountInternalIds);
  return { period: "once", categoryId: null, accountInternalIds };
}

export async function createSavingsGoal(input: {
  name: string;
  targetAmount: number;
  targetDate: string | null;
  notes: string | null;
  source: string;
  period: string;
  categoryId: number | null;
  accountInternalIds: string[];
  value: number;
  valueCurrency: string;
}): Promise<number> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw await serverError("invalidTargetAmount");
  }
  const resolved = await resolveSavingsGoalSource(
    userId,
    input.source,
    input.period,
    input.categoryId,
    input.accountInternalIds,
  );
  const isManual = input.source === "manual";
  if (isManual && (!Number.isFinite(input.value) || input.value < 0)) {
    throw await serverError("invalidValue");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO savings_goals (user_id, name, target_amount, target_date, notes, period, category_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        userId,
        name,
        input.targetAmount,
        isManual ? input.targetDate : null,
        input.notes?.trim() || null,
        resolved.period,
        resolved.categoryId,
      ],
    );
    const goalId = rows[0].id;
    await replaceSavingsGoalAccounts(client, goalId, resolved.accountInternalIds);
    // Only manually-tracked goals ever get a snapshot - category/account
    // goals' progress is always computed live (see lib/data.ts
    // resolveSavingsGoals).
    if (isManual) {
      await client.query(
        "INSERT INTO savings_goal_values (savings_goal_id, value, value_currency) VALUES ($1, $2, $3)",
        [goalId, input.value, input.valueCurrency],
      );
    }
    await client.query("COMMIT");
    revalidatePath("/", "layout");
    return Number(goalId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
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
    accountInternalIds: string[];
  },
): Promise<void> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw await serverError("invalidTargetAmount");
  }
  const resolved = await resolveSavingsGoalSource(
    userId,
    input.source,
    input.period,
    input.categoryId,
    input.accountInternalIds,
  );
  const isManual = input.source === "manual";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query(
      `UPDATE savings_goals
       SET name = $1, target_amount = $2, target_date = $3, notes = $4, period = $5, category_id = $6,
           updated_at = now()
       WHERE id = $7 AND user_id = $8`,
      [
        name,
        input.targetAmount,
        isManual ? input.targetDate : null,
        input.notes?.trim() || null,
        resolved.period,
        resolved.categoryId,
        goalId,
        userId,
      ],
    );
    if (rowCount === 0) {
      throw await serverError("invalidGoal");
    }
    await replaceSavingsGoalAccounts(client, goalId, resolved.accountInternalIds);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/", "layout");
}

export async function addSavingsGoalValue(goalId: number, value: number, valueCurrency: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(value) || value < 0) {
    throw await serverError("invalidValue");
  }

  const { rows } = await pool.query("SELECT 1 FROM savings_goals WHERE id = $1 AND user_id = $2", [
    goalId,
    userId,
  ]);
  if (rows.length === 0) {
    throw await serverError("invalidGoal");
  }

  await pool.query("INSERT INTO savings_goal_values (savings_goal_id, value, value_currency) VALUES ($1, $2, $3)", [
    goalId,
    value,
    valueCurrency,
  ]);
  revalidatePath("/", "layout");
}

export async function deleteSavingsGoal(goalId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM savings_goals WHERE id = $1 AND user_id = $2", [goalId, userId]);
  revalidatePath("/", "layout");
}

export async function createDebt(input: {
  name: string;
  type: string;
  notes: string | null;
  value: number;
  valueCurrency: string;
}): Promise<number> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!DEBT_TYPE_VALUES.has(input.type)) {
    throw await serverError("invalidType");
  }
  if (!Number.isFinite(input.value) || input.value < 0) {
    throw await serverError("invalidValue");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO debts (user_id, name, type, notes) VALUES ($1, $2, $3, $4) RETURNING id",
      [userId, name, input.type, input.notes?.trim() || null],
    );
    const debtId = rows[0].id;
    await client.query(
      "INSERT INTO debt_values (debt_id, value, value_currency) VALUES ($1, $2, $3)",
      [debtId, input.value, input.valueCurrency],
    );
    await client.query("COMMIT");
    revalidatePath("/", "layout");
    return Number(debtId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateDebtDetails(
  debtId: number,
  input: { name: string; type: string; notes: string | null },
): Promise<void> {
  const userId = await getCurrentUserId();
  const name = input.name.trim();
  if (!name) {
    throw await serverError("nameRequired");
  }
  if (!DEBT_TYPE_VALUES.has(input.type)) {
    throw await serverError("invalidType");
  }

  const { rowCount } = await pool.query(
    "UPDATE debts SET name = $1, type = $2, notes = $3, updated_at = now() WHERE id = $4 AND user_id = $5",
    [name, input.type, input.notes?.trim() || null, debtId, userId],
  );
  if (rowCount === 0) {
    throw await serverError("invalidDebt");
  }
  revalidatePath("/", "layout");
}

export async function addDebtValue(debtId: number, value: number, valueCurrency: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(value) || value < 0) {
    throw await serverError("invalidValue");
  }

  const { rows } = await pool.query("SELECT 1 FROM debts WHERE id = $1 AND user_id = $2", [
    debtId,
    userId,
  ]);
  if (rows.length === 0) {
    throw await serverError("invalidDebt");
  }

  await pool.query("INSERT INTO debt_values (debt_id, value, value_currency) VALUES ($1, $2, $3)", [
    debtId,
    value,
    valueCurrency,
  ]);
  revalidatePath("/", "layout");
}

export async function deleteDebt(debtId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM debts WHERE id = $1 AND user_id = $2", [debtId, userId]);
  revalidatePath("/", "layout");
}

export async function setCashOnHand(value: number, valueCurrency: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(value) || value < 0) {
    throw await serverError("invalidValue");
  }

  await pool.query("INSERT INTO cash_values (user_id, value, value_currency) VALUES ($1, $2, $3)", [
    userId,
    value,
    valueCurrency,
  ]);
  revalidatePath("/", "layout");
}

export async function setVoucherOnHand(value: number, valueCurrency: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(value) || value < 0) {
    throw await serverError("invalidValue");
  }

  await pool.query("INSERT INTO vacation_voucher_values (user_id, value, value_currency) VALUES ($1, $2, $3)", [
    userId,
    value,
    valueCurrency,
  ]);
  revalidatePath("/", "layout");
}

// `color` undefined leaves an existing budget's color untouched, null resets
// it to the category's color.
export async function setBudget(categoryId: number, amount: number, color?: string | null): Promise<void> {
  const userId = await getCurrentUserId();
  if (!Number.isFinite(amount) || amount <= 0) {
    throw await serverError("invalidAmount");
  }
  if (color && !HEX_COLOR_RE.test(color)) {
    throw await serverError("invalidColor");
  }

  const { rows } = await pool.query("SELECT 1 FROM categories WHERE id = $1 AND user_id = $2", [
    categoryId,
    userId,
  ]);
  if (rows.length === 0) {
    throw await serverError("invalidCategory");
  }

  await pool.query(
    `INSERT INTO budgets (user_id, category_id, amount, color) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, category_id) DO UPDATE
     SET amount = EXCLUDED.amount,
         color = CASE WHEN $5 THEN EXCLUDED.color ELSE budgets.color END,
         updated_at = now()`,
    [userId, categoryId, amount, color ?? null, color !== undefined],
  );
  revalidatePath("/", "layout");
}

export async function deleteBudget(budgetId: number): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM budgets WHERE id = $1 AND user_id = $2", [budgetId, userId]);
  revalidatePath("/", "layout");
}

export async function ignoreRecurringTransaction(
  accountInternalId: string,
  labelKey: string,
  label: string,
): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query(
    `INSERT INTO ignored_recurring_transactions (user_id, account_internal_id, label_key, label)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, account_internal_id, label_key) DO UPDATE SET label = EXCLUDED.label`,
    [userId, accountInternalId, labelKey, label],
  );
  revalidatePath("/subscriptions");
}

export async function unignoreRecurringTransaction(accountInternalId: string, labelKey: string): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query(
    "DELETE FROM ignored_recurring_transactions WHERE user_id = $1 AND account_internal_id = $2 AND label_key = $3",
    [userId, accountInternalId, labelKey],
  );
  revalidatePath("/subscriptions");
}

export async function dismissAlert(key: string, label: string): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query(
    `INSERT INTO dismissed_alerts (user_id, alert_key, label)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, alert_key) DO UPDATE SET label = EXCLUDED.label`,
    [userId, key, label],
  );
  revalidatePath("/", "layout");
}

export async function undismissAlert(key: string): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM dismissed_alerts WHERE user_id = $1 AND alert_key = $2", [userId, key]);
  revalidatePath("/", "layout");
}

export async function setDateRangeCookie(
  value: { preset: string } | { from: string; to: string } | null,
): Promise<void> {
  const store = await cookies();
  // "Tout" gets its own sentinel value rather than deleting the cookie -
  // an absent cookie means "never chosen" (defaults to the current month),
  // which would otherwise be indistinguishable from an explicit "Tout". A
  // preset is stored as its relative key (e.g. "preset:thisMonth") instead
  // of resolved dates, so it can be re-resolved against today on every read.
  store.set(RANGE_COOKIE_NAME, encodeDateRangeCookieValue(value), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

export async function setTransactionFiltersCookie(filters: TransactionFilters): Promise<void> {
  const store = await cookies();
  store.set(FILTERS_COOKIE_NAME, JSON.stringify(filters), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

export async function setDisplayCurrencyCookie(code: string): Promise<void> {
  const store = await cookies();
  store.set(DISPLAY_CURRENCY_COOKIE, code, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

export async function setLowBalanceThresholdCookie(amount: number): Promise<void> {
  if (!Number.isFinite(amount) || amount < 0) {
    throw await serverError("invalidAmount");
  }
  const store = await cookies();
  store.set(LOW_BALANCE_THRESHOLD_COOKIE, String(amount), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

export async function setLocaleCookie(locale: string): Promise<void> {
  if (!isLocalePreference(locale)) throw new Error("Invalid locale");
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

export async function createCredentialExchangeRequest(): Promise<{ passphrase: string; expiresAt: string }> {
  const userId = await getCurrentUserId();
  // Copy-pasted into the extension popup, not typed, so length doesn't
  // matter - base64url keeps it free of characters that could get mangled
  // by a paste target (no quotes, slashes, plus signs).
  const passphrase = crypto.randomBytes(18).toString("base64url");

  const { rows } = await pool.query<{ expires_at: Date }>(
    "INSERT INTO credential_exchange_requests (user_id, passphrase) VALUES ($1, $2) RETURNING expires_at",
    [userId, passphrase],
  );
  return { passphrase, expiresAt: rows[0].expires_at.toISOString() };
}

interface ExtensionPayload {
  login?: { identifier?: string; keypad?: string; sessionId?: string };
  account?: { contract_id?: string };
}

export async function submitCredentialPayload(payload: string): Promise<void> {
  const userId = await getCurrentUserId();
  const trimmed = payload.trim();
  if (!trimmed) {
    throw await serverError("pasteExtensionInfo");
  }

  const { rows } = await pool.query<{ id: string; passphrase: string }>(
    `SELECT id, passphrase FROM credential_exchange_requests
     WHERE user_id = $1 AND used_at IS NULL AND expires_at > now()
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId],
  );
  const request = rows[0];
  if (!request) {
    throw await serverError("passphraseExpired");
  }

  // Mirrors src/worker/script/decrypt.py: the extension compresses the JSON
  // payload with LZString then encrypts it with CryptoJS's passphrase-based
  // AES (OpenSSL-salted format) - using the same two JS libraries here
  // (rather than reimplementing the KDF/cipher) guarantees compatibility.
  let data: ExtensionPayload;
  try {
    const compressed = CryptoJS.AES.decrypt(trimmed, request.passphrase).toString(CryptoJS.enc.Utf8);
    const json = LZString.decompressFromBase64(compressed);
    if (!json) {
      throw new Error("empty");
    }
    data = JSON.parse(json);
  } catch {
    throw await serverError("decryptFailed");
  }

  const identifier = data.login?.identifier;
  const keypad = data.login?.keypad;
  const sessionId = data.login?.sessionId;
  const contractId = data.account?.contract_id;
  if (!identifier || !keypad || !sessionId || !contractId) {
    throw await serverError("incompleteInfo");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Re-encrypted with pgcrypto for storage - same pattern and the same
    // CREDENTIALS_ENCRYPTION_KEY as src/worker/script/seed_credentials.py,
    // which is unrelated to the transport passphrase above. Upserted on
    // user_id (UNIQUE) since this is "their current LCL session", not a
    // history - reconnecting replaces it rather than leaving the worker
    // with multiple, possibly-stale rows to try for the same user.
    await client.query(
      `INSERT INTO lcl_credentials (user_id, identifier, keypad, session_id, contract_id)
       VALUES ($1, pgp_sym_encrypt($2, $6), pgp_sym_encrypt($3, $6), pgp_sym_encrypt($4, $6), pgp_sym_encrypt($5, $6))
       ON CONFLICT (user_id) DO UPDATE SET
         identifier = EXCLUDED.identifier,
         keypad = EXCLUDED.keypad,
         session_id = EXCLUDED.session_id,
         contract_id = EXCLUDED.contract_id,
         updated_at = now()`,
      [userId, identifier, keypad, sessionId, contractId, process.env.CREDENTIALS_ENCRYPTION_KEY],
    );
    await client.query("UPDATE credential_exchange_requests SET used_at = now() WHERE id = $1", [request.id]);
    // Requests an immediate sync rather than waiting for the worker's next
    // 30-minute tick - covers both a brand new connection and a refreshed
    // one (e.g. after the old session expired).
    await client.query("INSERT INTO sync_requests (user_id) VALUES ($1)", [userId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/", "layout");
}

export async function completeOnboarding(): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("UPDATE users SET onboarded_at = now() WHERE id = $1", [userId]);
  revalidatePath("/", "layout");
}

// Every table that references users.id (lcl_credentials, categories,
// credential_exchange_requests, accounts -> account_balances/transactions/
// pending_transactions, assets -> asset_values, debts -> debt_values,
// cash_values, budgets, income_predictions, user_sessions) is ON DELETE
// CASCADE in schema.sql, so deleting the row here wipes everything tied to
// the account in one go - including every signed-in session, on every
// device. Deliberately skips revalidatePath: with this session's own row
// gone, re-rendering the current (app) route would bounce to /login before
// the client's sign-out gets to clear the cookie.
export async function deleteAccount(): Promise<void> {
  const userId = await getCurrentUserId();
  await pool.query("DELETE FROM users WHERE id = $1", [userId]);
}

export async function requestSync(): Promise<void> {
  const userId = await getCurrentUserId();

  const hasCredentials = await getHasLclCredentials(userId);
  if (!hasCredentials) {
    throw await serverError("connectLclFirst");
  }

  const { rows } = await pool.query(
    "SELECT 1 FROM sync_requests WHERE user_id = $1 AND status IN ('pending', 'running') LIMIT 1",
    [userId],
  );
  if (rows.length > 0) {
    throw await serverError("syncAlreadyRunning");
  }

  await pool.query("INSERT INTO sync_requests (user_id) VALUES ($1)", [userId]);
  revalidatePath("/", "layout");
}

export async function getSessions(): Promise<UserSession[]> {
  const userId = await getCurrentUserId();
  return sessions.listSessions(userId, await getCurrentSessionId());
}

export async function revokeSession(sessionId: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!sessions.isSessionId(sessionId)) {
    throw await serverError("invalidSession");
  }
  if (!(await sessions.revokeSession(userId, await getCurrentSessionId(), sessionId))) {
    throw await serverError("sessionTooRecentToRevoke");
  }
}

export async function revokeOtherSessions(): Promise<void> {
  const userId = await getCurrentUserId();
  await sessions.revokeOtherSessions(userId, await getCurrentSessionId());
}

// Applies to the current session right away, and is remembered in a cookie
// so the next sign-in on this device starts with the same duration (see
// createSession in lib/sessions.ts).
export async function setSessionDuration(seconds: number): Promise<void> {
  const sessionId = await getCurrentSessionId();
  if (!isSessionDuration(seconds)) {
    throw await serverError("invalidSessionDuration");
  }
  await pool.query("UPDATE user_sessions SET idle_timeout_seconds = $1 WHERE id = $2", [seconds, sessionId]);
  const store = await cookies();
  store.set(SESSION_DURATION_COOKIE, String(seconds), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
