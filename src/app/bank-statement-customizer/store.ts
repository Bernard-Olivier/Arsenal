import { create } from "zustand";
import { isEdited, restoreTransaction } from "@/src/app/bank-statement-customizer/_lib/editTransaction";
import { parseStatement } from "@/src/app/bank-statement-customizer/_lib/parseStatement";
import {
  getSalaryPeriods,
  getStatementRange,
} from "@/src/app/bank-statement-customizer/_lib/periods";
import {
  clearSavedData,
  loadBudgets,
  loadExcludedCategories,
  saveBudgets,
  saveExcludedCategories,
} from "@/src/app/bank-statement-customizer/_lib/savedData";
import type {
  Budget,
  OwnDates,
  StatementError,
  StatementResult,
  Transaction,
} from "@/src/app/bank-statement-customizer/_lib/types";

/** State and actions for the uploaded statement. Only `excludedCategories` and `budgets` are saved in the browser. */
type StatementState = {
  /** Transactions of the loaded statement, newest first. Null when none is loaded. */
  transactions: Transaction[] | null;
  /** The same transactions as they were uploaded. Never changed. At least one, or null when none is loaded. */
  uploadedTransactions: Transaction[] | null;
  /** Why the last upload was rejected, if it was. */
  error: StatementError | null;
  /**
   * Shows the period that contains this date. Set to the start of a period, but
   * the periods can change after that. Null when no statement is loaded.
   */
  selectedPeriodStart: string | null;
  /** Dates chosen by the user, shown instead of the selected period. Null when not in use. */
  ownDates: OwnDates | null;
  /** Category the transaction list is filtered to, blank when uncategorised. Null means all. */
  selectedCategory: string | null;
  /** Text to search for in the transaction list. */
  search: string;
  /** Categories left out of the totals, blank when uncategorised. */
  excludedCategories: string[];
  /** Budgets, at most one per category. */
  budgets: Budget[];
  /** `id` of the transaction being edited, or null when none is. */
  editingId: number | null;
  /** The transaction deleted last, while it can still be put back. */
  deletedTransaction: Transaction | null;
  /**
   * Replaces the statement with the one in `files`, or with an error when it
   * can't be loaded. Ignored if `clear` or another upload happens first.
   */
  loadFiles: (files: File[]) => Promise<void>;
  /** Shows the period that starts on `start`, without filters. */
  selectPeriod: (start: string) => void;
  /** Shows the user's own dates, or the selected period again when null, without filters. */
  setOwnDates: (ownDates: OwnDates | null) => void;
  /** Filters the transaction list to a category, or shows all when null. */
  selectCategory: (category: string | null) => void;
  /** Searches the transaction list. */
  setSearch: (search: string) => void;
  /** Shows all transactions in the selected dates again. */
  clearFilters: () => void;
  /** Leaves a category out of the totals, or includes it again, and saves the choice. */
  toggleExcluded: (category: string) => void;
  /** Sets or changes the budget of a category, and saves it. */
  setBudget: (budget: Budget) => void;
  /** Removes the budget of a category, and saves that. */
  removeBudget: (category: string) => void;
  /** Removes everything saved in the browser: no budgets, and the default excluded categories. */
  clearSavedData: () => void;
  /** Opens the edit dialog for the transaction with this `id`. */
  openEditor: (id: number) => void;
  /** Closes the edit dialog without saving. */
  closeEditor: () => void;
  /**
   * Replaces the transaction with the same `id`, and closes the edit dialog.
   * The last delete can't be undone after that, unless nothing changed.
   */
  saveTransaction: (transaction: Transaction) => void;
  /** Gives the transaction with this `id` its uploaded values again, and closes the edit dialog. */
  resetTransaction: (id: number) => void;
  /** Deletes the transaction with this `id`, and closes the edit dialog. */
  deleteTransaction: (id: number) => void;
  /** Puts the last deleted transaction back. */
  undoDelete: () => void;
  /** Gives up on undoing the last delete. */
  dismissDelete: () => void;
  /** Removes the statement and any error, and drops an upload still being read. */
  clear: () => void;
};

/** Filters that show the whole transaction list. */
const NO_FILTERS = { selectedCategory: null, search: "" };

/** State without a statement. */
const NO_STATEMENT = {
  transactions: null,
  uploadedTransactions: null,
  error: null,
  selectedPeriodStart: null,
  ownDates: null,
  editingId: null,
  deletedTransaction: null,
  ...NO_FILTERS,
};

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

/** State for a newly uploaded statement, showing its latest period. */
function getStatementState(transactions: Transaction[]) {
  const periods = getSalaryPeriods(transactions, getStatementRange(transactions));
  return {
    ...NO_STATEMENT,
    transactions,
    uploadedTransactions: transactions,
    selectedPeriodStart: periods[periods.length - 1].start,
  };
}

/** Zustand store backing the Bank Statement Customizer. */
export const useStatementStore = create<StatementState>((set, get) => {
  /** Goes up on every upload and clear, so an outdated read can be recognised. */
  let version = 0;

  return {
    ...NO_STATEMENT,
    excludedCategories: loadExcludedCategories(),
    budgets: loadBudgets(),

    loadFiles: async files => {
      // Dropping something other than a file, such as text, gives an empty list.
      if (files.length === 0) return;
      const ownVersion = ++version;
      const result = await readStatement(files);
      if (ownVersion !== version) return;
      set(
        result.ok
          ? getStatementState(result.transactions)
          : { ...NO_STATEMENT, error: result.error }
      );
    },

    selectPeriod: start => set({ selectedPeriodStart: start, ...NO_FILTERS }),

    setOwnDates: ownDates => set({ ownDates, ...NO_FILTERS }),

    selectCategory: category => set({ selectedCategory: category }),

    setSearch: search => set({ search }),

    clearFilters: () => set(NO_FILTERS),

    toggleExcluded: category => {
      const { excludedCategories: current } = get();
      const excludedCategories = current.includes(category)
        ? current.filter(excluded => excluded !== category)
        : [...current, category];
      set({ excludedCategories });
      saveExcludedCategories(excludedCategories);
    },

    setBudget: budget => {
      const others = get().budgets.filter(({ category }) => category !== budget.category);
      const budgets = [...others, budget];
      set({ budgets });
      saveBudgets(budgets);
    },

    removeBudget: category => {
      const budgets = get().budgets.filter(budget => budget.category !== category);
      set({ budgets });
      saveBudgets(budgets);
    },

    clearSavedData: () => {
      clearSavedData();
      set({ budgets: loadBudgets(), excludedCategories: loadExcludedCategories() });
    },

    openEditor: id => set({ editingId: id }),

    closeEditor: () => set({ editingId: null }),

    saveTransaction: transaction =>
      set(({ transactions }) => {
        const current = transactions?.find(({ id }) => id === transaction.id);
        if (!transactions || !current || !isEdited(transaction, current)) return { editingId: null };
        return {
          transactions: transactions.map(other => (other === current ? transaction : other)),
          editingId: null,
          deletedTransaction: null,
        };
      }),

    resetTransaction: id => {
      const uploaded = get().uploadedTransactions?.[id];
      if (uploaded) get().saveTransaction(uploaded);
    },

    deleteTransaction: id =>
      set(({ transactions }) => ({
        transactions: transactions?.filter(transaction => transaction.id !== id) ?? null,
        editingId: null,
        deletedTransaction: transactions?.find(transaction => transaction.id === id) ?? null,
      })),

    undoDelete: () =>
      set(({ transactions, deletedTransaction }) =>
        transactions && deletedTransaction
          ? {
              transactions: restoreTransaction(transactions, deletedTransaction),
              deletedTransaction: null,
            }
          : {}
      ),

    dismissDelete: () => set({ deletedTransaction: null }),

    clear: () => {
      version++;
      set(NO_STATEMENT);
    },
  };
});
