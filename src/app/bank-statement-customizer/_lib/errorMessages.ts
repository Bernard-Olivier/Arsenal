import type { BudgetError, DatesError, EditError, StatementError } from "./types";

/** User-facing message for a statement that couldn't be loaded. */
export function getErrorMessage(error: StatementError): string {
  switch (error.code) {
    case "multiple-files":
      return "Upload one file at a time.";
    case "unreadable-file":
      return "That file couldn't be read. Try again.";
    case "wrong-header":
      return "That doesn't look like a Capitec statement. Export the statement as CSV and upload it unchanged.";
    case "no-transactions":
      return "That statement has no transactions.";
    case "bad-row":
      return `Line ${error.line} of that file couldn't be read, so the statement wasn't loaded. Export it again and upload it unchanged.`;
  }
}

/** User-facing message for own dates that can't be used. */
export function getDatesErrorMessage(error: DatesError): string {
  switch (error) {
    case "blank-date":
      return "Enter a start date and an end date.";
    case "outside-statement":
      return "Choose dates within the statement.";
    case "start-after-end":
      return "The start date must be on or before the end date.";
  }
}

/** User-facing message for a value that can't be saved. */
export function getEditErrorMessage(error: EditError): string {
  switch (error) {
    case "blank-description":
      return "Enter a description.";
    case "blank-category":
      return "Enter a category name, or pick Uncategorised.";
    case "invalid-amount":
      return "Enter an amount like 1234.56, without spaces or a currency symbol.";
    case "must-not-be-negative":
      return "This amount can't be negative.";
    case "must-not-be-positive":
      return "This amount can't be positive. Start it with a minus sign.";
  }
}

/** User-facing message for a budget amount that can't be used. */
export function getBudgetErrorMessage(error: BudgetError): string {
  switch (error) {
    case "blank-amount":
      return "Enter an amount.";
    case "invalid-amount":
      return "Enter an amount like 1500.00, without spaces or a currency symbol.";
    case "negative-amount":
      return "A budget can't be negative.";
  }
}
