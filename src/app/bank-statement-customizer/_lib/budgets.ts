import { parseCents } from "./parseStatement";
import type { BudgetComparison, BudgetError } from "./types";

/**
 * Reads a budget amount typed by the user, e.g. `1500`, `1500.50` or `1500,50`.
 * @returns The amount in cents, or why it can't be used.
 */
export function parseBudgetAmount(text: string): number | BudgetError {
  const amount = parseCents(text.replace(",", "."));
  if (amount === null) return "blank-amount";
  if (amount === undefined) return "invalid-amount";
  return amount < 0 ? "negative-amount" : amount;
}

/**
 * Compares a category's total with its budget. Refunds beyond the spending don't add to the budget.
 * @param net Money in plus money out in cents, signed as in the file.
 * @param amount Budget in cents.
 */
export function compareWithBudget(net: number, amount: number): BudgetComparison {
  const spent = Math.max(0, -net);
  return { spent, remaining: amount - spent };
}
