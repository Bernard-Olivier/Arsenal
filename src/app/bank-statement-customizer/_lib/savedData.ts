import { TRANSFER_CATEGORY } from "./categories";
import type { Budget } from "./types";

/** Browser storage key for the excluded categories. */
const EXCLUDED_KEY = "bank-statement-customizer:excluded-categories";

/** Browser storage key for the budgets. */
const BUDGETS_KEY = "bank-statement-customizer:budgets";

/** Categories excluded until the user changes them. */
const DEFAULT_EXCLUDED = [TRANSFER_CATEGORY];

/** Loads the excluded categories, or the default when none are saved or they can't be read. */
export function loadExcludedCategories(): string[] {
  const saved = load(EXCLUDED_KEY);
  return Array.isArray(saved) && saved.every(category => typeof category === "string")
    ? saved
    : [...DEFAULT_EXCLUDED];
}

/** Saves the excluded categories. Does nothing when the browser doesn't allow it. */
export function saveExcludedCategories(categories: string[]): void {
  save(EXCLUDED_KEY, categories);
}

/** Loads the budgets, or an empty list when none are saved or they can't be read. */
export function loadBudgets(): Budget[] {
  const saved = load(BUDGETS_KEY);
  return Array.isArray(saved) && saved.every(isBudget) ? saved : [];
}

/** Saves the budgets. Does nothing when the browser doesn't allow it. */
export function saveBudgets(budgets: Budget[]): void {
  save(BUDGETS_KEY, budgets);
}

/** Removes everything the tool has saved. Does nothing when the browser doesn't allow it. */
export function clearSavedData(): void {
  try {
    localStorage.removeItem(EXCLUDED_KEY);
    localStorage.removeItem(BUDGETS_KEY);
  } catch {
    // Storage is missing or blocked.
  }
}

/** True when a saved value is a usable `Budget`. */
function isBudget(value: unknown): value is Budget {
  if (typeof value !== "object" || value === null) return false;
  const { category, amount } = value as Partial<Budget>;
  return typeof category === "string" && Number.isSafeInteger(amount) && Number(amount) >= 0;
}

/** Reads one saved value, or null when there is none or it can't be read. */
function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    // Storage is missing or blocked, or holds something else.
    return null;
  }
}

/** Saves one value, if the browser allows it. */
function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is missing, blocked or full.
  }
}
