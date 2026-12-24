import { create } from "zustand";
import { parseStatement } from "@/src/app/bank-statement-customizer/_lib/parseStatement";
import type {
  OwnDates,
  StatementError,
  StatementResult,
  Transaction,
} from "@/src/app/bank-statement-customizer/_lib/types";

/** State and actions for the uploaded statement. Held in memory only. */
type StatementState = {
  /** Transactions of the loaded statement, newest first. Null when none is loaded. */
  transactions: Transaction[] | null;
  /** Why the last upload was rejected, if it was. */
  error: StatementError | null;
  /** Start date of the period to show. Null means the latest period. */
  selectedPeriodStart: string | null;
  /** Dates chosen by the user, shown instead of the selected period. Null when not in use. */
  ownDates: OwnDates | null;
  /**
   * Replaces the statement with the one in `files`, or with an error when it
   * can't be loaded. Ignored if `clear` or another upload happens first.
   */
  loadFiles: (files: File[]) => Promise<void>;
  /** Shows the period that starts on `start`. */
  selectPeriod: (start: string) => void;
  /** Shows the user's own dates, or the selected period again when null. */
  setOwnDates: (ownDates: OwnDates | null) => void;
  /** Removes the statement and any error, and drops an upload still being read. */
  clear: () => void;
};

/** Period selection for a new or removed statement. */
const NO_SELECTION = { selectedPeriodStart: null, ownDates: null };

/** Reads and parses the uploaded files, of which there must be exactly one. */
async function readStatement(files: File[]): Promise<StatementResult> {
  if (files.length !== 1) return { ok: false, error: { code: "multiple-files" } };
  let text: string;
  try {
    text = await files[0].text();
  } catch {
    return { ok: false, error: { code: "unreadable-file" } };
  }
  return parseStatement(text);
}

/** Zustand store backing the Bank Statement Customizer. */
export const useStatementStore = create<StatementState>(set => {
  /** Goes up on every upload and clear, so an outdated read can be recognised. */
  let version = 0;

  return {
    transactions: null,
    error: null,
    ...NO_SELECTION,

    loadFiles: async files => {
      // Dropping something other than a file, such as text, gives an empty list.
      if (files.length === 0) return;
      const ownVersion = ++version;
      const result = await readStatement(files);
      if (ownVersion !== version) return;
      set(
        result.ok
          ? { transactions: result.transactions, error: null, ...NO_SELECTION }
          : { transactions: null, error: result.error, ...NO_SELECTION }
      );
    },

    selectPeriod: start => set({ selectedPeriodStart: start }),

    setOwnDates: ownDates => set({ ownDates }),

    clear: () => {
      version++;
      set({ transactions: null, error: null, ...NO_SELECTION });
    },
  };
});
