/** One transaction from a Capitec statement. Amounts are in cents, null when blank, signed as in the file. */
export type Transaction = {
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
