import { getCategory, SALARY_CATEGORY, TRANSFER_CATEGORY } from "./categories";
import { formatPlainCents } from "./format";
import { parseCents } from "./parseStatement";
import type { EditError, EditErrors, EditResult, Transaction, TransactionValues } from "./types";

/** Returns the text to fill the form with. Amounts are in the file's format, e.g. `-1234.56`. */
export function getTransactionValues(transaction: Transaction): TransactionValues {
  return {
    description: transaction.description,
    category: getCategory(transaction),
    newCategory: null,
    moneyIn: formatPlainCents(transaction.moneyIn),
    moneyOut: formatPlainCents(transaction.moneyOut),
    fee: formatPlainCents(transaction.fee),
  };
}

/**
 * Checks the form's values and applies them. Unchanged and uploaded values are always accepted.
 * @param transaction Transaction the form was filled with.
 * @param uploaded The same transaction as it was uploaded.
 * @param values Text from the form.
 * @param categories Existing categories, whose names are reused.
 */
export function applyEdit(
  transaction: Transaction,
  uploaded: Transaction,
  values: TransactionValues,
  categories: string[]
): EditResult {
  const moneyIn = parseCents(values.moneyIn);
  const moneyOut = parseCents(values.moneyOut);
  const fee = parseCents(values.fee);

  const errors: EditErrors = {};
  const wasBlank = [transaction, uploaded].some(({ description }) => description.trim() === "");
  if (values.description.trim() === "" && !wasBlank) {
    errors.description = "blank-description";
  }
  if (values.newCategory?.trim() === "") errors.newCategory = "blank-category";
  const moneyInError = getAmountError(moneyIn, [transaction.moneyIn, uploaded.moneyIn], 1);
  if (moneyInError) errors.moneyIn = moneyInError;
  const moneyOutError = getAmountError(moneyOut, [transaction.moneyOut, uploaded.moneyOut], -1);
  if (moneyOutError) errors.moneyOut = moneyOutError;
  const feeError = getAmountError(fee, [transaction.fee, uploaded.fee], -1);
  if (feeError) errors.fee = feeError;

  // An undefined amount always has an error. Checked here so that the types show it.
  if (
    Object.keys(errors).length > 0 ||
    moneyIn === undefined ||
    moneyOut === undefined ||
    fee === undefined
  ) {
    return { ok: false, errors };
  }
  const unchanged = [transaction, uploaded].find(other => values.category === getCategory(other));
  const category =
    values.newCategory === null
      ? (unchanged?.category ?? values.category)
      : matchCategory(values.newCategory, [...categories, uploaded.category]);
  return {
    ok: true,
    transaction: { ...transaction, description: values.description, category, moneyIn, moneyOut, fee },
  };
}

/** True when any value the user can edit differs from the uploaded transaction. */
export function isEdited(transaction: Transaction, uploaded: Transaction): boolean {
  return (
    transaction.description !== uploaded.description ||
    transaction.category !== uploaded.category ||
    transaction.moneyIn !== uploaded.moneyIn ||
    transaction.moneyOut !== uploaded.moneyOut ||
    transaction.fee !== uploaded.fee
  );
}

/** Puts a deleted transaction back in its original position. */
export function restoreTransaction(
  transactions: Transaction[],
  transaction: Transaction
): Transaction[] {
  return [...transactions, transaction].sort((a, b) => a.id - b.id);
}

/**
 * Checks one amount.
 * @param amount New amount in cents, null when blank, undefined when invalid.
 * @param accepted Amounts allowed whatever their sign.
 * @param sign 1 when the amount can't be negative, -1 when it can't be positive.
 */
function getAmountError(
  amount: number | null | undefined,
  accepted: (number | null)[],
  sign: 1 | -1
): EditError | null {
  if (amount === undefined) return "invalid-amount";
  if (amount === null || accepted.includes(amount) || amount * sign >= 0) return null;
  return sign === 1 ? "must-not-be-negative" : "must-not-be-positive";
}

/**
 * Returns the existing category that matches a typed one apart from capitals and outer
 * spaces, or a new one. `Salary` and `Transfer` always match, because they are treated differently.
 */
function matchCategory(typed: string, categories: string[]): string {
  const name = typed.trim();
  const special = [SALARY_CATEGORY, TRANSFER_CATEGORY].find(
    category => category.toLowerCase() === name.toLowerCase()
  );
  if (special) return categories.find(category => category.trim() === special) ?? special;
  if (categories.includes(typed)) return typed;
  return categories.find(category => category.trim().toLowerCase() === name.toLowerCase()) ?? name;
}
