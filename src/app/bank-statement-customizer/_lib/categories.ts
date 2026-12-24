import type { Budget, CategoryTotal, Transaction } from "./types";

/** Category of the transactions that start a period. */
export const SALARY_CATEGORY = "Salary";

/** Category that starts excluded from the totals. */
export const TRANSFER_CATEGORY = "Transfer";

/** The transaction's exact category, but without outer spaces when it is blank or `Transfer`. */
export function getCategory(transaction: Transaction): string {
  const trimmed = transaction.category.trim();
  return trimmed === "" || trimmed === TRANSFER_CATEGORY ? trimmed : transaction.category;
}

/** Text to show for a category returned by `getCategory`. */
export function getCategoryName(category: string): string {
  return category === "" ? "Uncategorised" : category;
}

/** Returns each distinct category that has transactions or a budget, by name. */
export function getCategories(transactions: Transaction[], budgets: Budget[]): string[] {
  const categories = [
    ...transactions.map(getCategory),
    ...budgets.map(({ category }) => category),
  ];
  return [...new Set(categories)].sort(compareCategories);
}

/**
 * Adds up the transactions per category, lowest net first, then by name.
 * @param categories Categories to list even when they have no transactions.
 */
export function getCategoryTotals(
  transactions: Transaction[],
  categories: string[]
): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>(
    categories.map(category => [category, { category, net: 0, count: 0 }])
  );
  for (const transaction of transactions) {
    const category = getCategory(transaction);
    const total = totals.get(category) ?? { category, net: 0, count: 0 };
    total.net += (transaction.moneyIn ?? 0) + (transaction.moneyOut ?? 0);
    total.count++;
    totals.set(category, total);
  }
  return [...totals.values()].sort(
    (a, b) => a.net - b.net || compareCategories(a.category, b.category)
  );
}

/**
 * Finds transactions, keeping their order.
 * @param category Category to keep, or null for all.
 * @param search Text to find anywhere in the description, ignoring case and extra spaces.
 */
export function filterTransactions(
  transactions: Transaction[],
  category: string | null,
  search: string
): Transaction[] {
  const text = normaliseText(search);
  return transactions.filter(
    transaction =>
      (category === null || getCategory(transaction) === category) &&
      normaliseText(transaction.description).includes(text)
  );
}

/** Lower case, without outer or repeated spaces, which the page doesn't show either. */
function normaliseText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Leaves out transactions in an excluded category. */
export function getIncludedTransactions(
  transactions: Transaction[],
  excludedCategories: string[]
): Transaction[] {
  return transactions.filter(transaction => !excludedCategories.includes(getCategory(transaction)));
}

/** Sorts categories by the name shown. */
function compareCategories(a: string, b: string): number {
  return getCategoryName(a).localeCompare(getCategoryName(b));
}
