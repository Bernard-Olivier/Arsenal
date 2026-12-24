/** One transaction from a Capitec statement. Amounts are in cents, null when blank, signed as in the file. */
export type Transaction = {
  /** Position in the uploaded statement, newest first, counted from 0. */
  id: number;
  /** Row number from the `Nr` column. */
  nr: number;
  /** Local date and time as sortable text, e.g. `2025-07-01T01:24`. */
  transactionDate: string;
  /** Text from the `Description` column. */
  description: string;
  /** Text from the `Category` column, may be blank. */
  category: string;
  /** Money received. */
  moneyIn: number | null;
  /** Money spent, negative in Capitec exports. */
  moneyOut: number | null;
  /** Bank fee. */
  fee: number | null;
};

/** Why a statement file couldn't be loaded. Never includes statement contents. */
export type StatementError =
  | {
      /** More than one file, a file that can't be read, a header that isn't Capitec's, or no rows below it. */
      code: "multiple-files" | "unreadable-file" | "wrong-header" | "no-transactions";
    }
  | {
      /** A row couldn't be parsed. */
      code: "bad-row";
      /** Line in the file where the row starts, counted from 1. */
      line: number;
    };

/** Outcome of loading a statement: its transactions, or the reason it was rejected. */
export type StatementResult =
  | {
      /** The whole file is valid. */
      ok: true;
      /** Transactions, newest first. */
      transactions: Transaction[];
    }
  | {
      /** The file was rejected. */
      ok: false;
      /** Reason for the rejection. */
      error: StatementError;
    };

/** The dates an uploaded statement covers, as text like `2025-06-26`, both inclusive. */
export type StatementRange = {
  /** First date. */
  start: string;
  /** Last date. */
  end: string;
};

/** A range of dates to view. Dates are text like `2025-06-26`, both inclusive. */
export type Period = {
  /** First date. */
  start: string;
  /** Last date. */
  end: string;
  /**
   * `salary` starts on a salary date, `before-salary` is the incomplete part before
   * the first salary, and `whole-statement` is used when there is no salary.
   */
  kind: "salary" | "before-salary" | "whole-statement";
};

/** Dates chosen by the user, as text like `2025-06-26`, both inclusive. May be blank or invalid. */
export type OwnDates = {
  /** First date. */
  start: string;
  /** Last date. */
  end: string;
};

/** Why `OwnDates` can't be used. */
export type DatesError = "blank-date" | "outside-statement" | "start-after-end";

/** Totals for a list of transactions, in cents, signed as in the file. */
export type PeriodTotals = {
  /** Total money received. */
  moneyIn: number;
  /** Total money spent, including fees. */
  moneyOut: number;
  /** Total bank fees, already part of `moneyOut`. */
  fees: number;
  /** `moneyIn` plus `moneyOut`. */
  net: number;
};

/** Text in the form that edits a transaction. */
export type TransactionValues = {
  /** Description. */
  description: string;
  /** Picked category, blank when uncategorised. */
  category: string;
  /** Name typed for a new category, used instead of `category`. Null when one is picked. */
  newCategory: string | null;
  /** Money in, e.g. `1234.56`. May be blank. */
  moneyIn: string;
  /** Money out, e.g. `-1234.56`. May be blank. */
  moneyOut: string;
  /** Fee, e.g. `-1.50`. May be blank. */
  fee: string;
};

/** Why a value in the form can't be saved. */
export type EditError =
  | "blank-description"
  | "blank-category"
  | "invalid-amount"
  | "must-not-be-negative"
  | "must-not-be-positive";

/** What is wrong with each field of the form. Fields without an error are left out. */
export type EditErrors = Partial<Record<keyof TransactionValues, EditError>>;

/** Outcome of editing a transaction. */
export type EditResult =
  | {
      /** All values are valid. */
      ok: true;
      /** The edited transaction. */
      transaction: Transaction;
    }
  | {
      /** At least one value is invalid. */
      ok: false;
      /** Reason per field. */
      errors: EditErrors;
    };

/** Total for one category. */
export type CategoryTotal = {
  /** Category as returned by `getCategory`, blank when uncategorised. */
  category: string;
  /** Money in plus money out, in cents, signed as in the file. */
  net: number;
  /** Number of transactions. */
  count: number;
};

/** The user's budget for one category. */
export type Budget = {
  /** Category as returned by `getCategory`, blank when uncategorised. */
  category: string;
  /** Planned spending in cents, zero or more. */
  amount: number;
};

/** Why a budget amount can't be used. */
export type BudgetError = "blank-amount" | "invalid-amount" | "negative-amount";

/** Spending in one category compared with its budget, in cents. */
export type BudgetComparison = {
  /** Money out less refunds, zero or more. */
  spent: number;
  /** Budget less `spent`, negative when over budget. */
  remaining: number;
};
