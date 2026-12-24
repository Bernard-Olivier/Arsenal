"use client";

import { useEffect } from "react";
import {
  filterTransactions,
  getCategories,
  getIncludedTransactions,
} from "@/src/app/bank-statement-customizer/_lib/categories";
import {
  getDatesErrorMessage,
  getErrorMessage,
} from "@/src/app/bank-statement-customizer/_lib/errorMessages";
import {
  getDatesError,
  getPeriodContaining,
  getSalaryPeriods,
  getStatementRange,
  getTransactionsBetween,
} from "@/src/app/bank-statement-customizer/_lib/periods";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";
import { useStatementStore } from "../store";
import { CategoryList } from "./CategoryList";
import { ClearSavedData } from "./ClearSavedData";
import { EditTransactionDialog } from "./EditTransactionDialog";
import { PeriodPicker } from "./PeriodPicker";
import { PeriodTotals } from "./PeriodTotals";
import { StatementUpload } from "./StatementUpload";
import { TransactionFilters } from "./TransactionFilters";
import { TransactionList } from "./TransactionList";
import { UndoDelete } from "./UndoDelete";

/** Statement upload with the loaded statement, or the error, below it, then the saved data. */
export default function StatementView() {
  /** Statement state and actions from the Zustand store. */
  const { transactions, uploadedTransactions, error, loadFiles, clear, clearSavedData } =
    useStatementStore();

  /**
   * Clears the statement when the user leaves. `pagehide` covers leaving the
   * site, where the browser may keep the page in memory for the back button.
   */
  useEffect(() => {
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, [clear]);

  return (
    <>
      <StatementUpload onFiles={loadFiles} />

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {getErrorMessage(error)}
        </p>
      )}

      {transactions && uploadedTransactions && (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-medium">Statement</h2>
            <button
              type="button"
              onClick={clear}
              className="rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30"
            >
              Clear
            </button>
          </div>
          <StatementPeriod
            transactions={transactions}
            uploadedTransactions={uploadedTransactions}
          />
        </>
      )}

      <ClearSavedData onClear={clearSavedData} />
    </>
  );
}

/** Props for `StatementPeriod`. */
type StatementPeriodProps = {
  /** All transactions of the statement, newest first. May be empty. */
  transactions: Transaction[];
  /** All transactions as they were uploaded, newest first. At least one. */
  uploadedTransactions: Transaction[];
};

/** The selected period or the user's own dates, with their totals and transactions. */
function StatementPeriod({ transactions, uploadedTransactions }: StatementPeriodProps) {
  /** Period selection and filters from the Zustand store. */
  const {
    selectedPeriodStart,
    ownDates,
    selectedCategory,
    search,
    excludedCategories,
    budgets,
    editingId,
    deletedTransaction,
    selectPeriod,
    setOwnDates,
    selectCategory,
    setSearch,
    clearFilters,
    toggleExcluded,
    setBudget,
    removeBudget,
    openEditor,
    closeEditor,
    saveTransaction,
    resetTransaction,
    deleteTransaction,
    undoDelete,
    dismissDelete,
  } = useStatementStore();

  const range = getStatementRange(uploadedTransactions);
  const periods = getSalaryPeriods(transactions, range);
  const period = getPeriodContaining(periods, selectedPeriodStart ?? range.end);
  const { start, end } = ownDates ?? period;
  const datesError = ownDates && getDatesError(start, end, range);
  const periodTransactions = getTransactionsBetween(transactions, start, end);
  const listedTransactions = filterTransactions(periodTransactions, selectedCategory, search);
  const categories = getCategories(transactions, budgets);
  const editedTransaction = transactions.find(({ id }) => id === editingId);

  return (
    <>
      <PeriodPicker
        periods={periods}
        period={period}
        ownDates={ownDates}
        onSelect={selectPeriod}
        onOwnDatesChange={setOwnDates}
      />
      {datesError ? (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {getDatesErrorMessage(datesError)}
        </p>
      ) : (
        <>
          <PeriodTotals
            transactions={getIncludedTransactions(periodTransactions, excludedCategories)}
          />
          {categories.length > 0 && (
            <CategoryList
              transactions={periodTransactions}
              categories={categories}
              selectedCategory={selectedCategory}
              onSelect={selectCategory}
              excludedCategories={excludedCategories}
              onToggleExcluded={toggleExcluded}
              budgets={budgets}
              onSetBudget={setBudget}
              onRemoveBudget={removeBudget}
            />
          )}
          <h2 className="mt-8 text-lg font-medium">Transactions</h2>
          {periodTransactions.length > 0 ? (
            <>
              <TransactionFilters
                search={search}
                category={selectedCategory}
                onSearchChange={setSearch}
                onCategoryClear={() => selectCategory(null)}
              />
              {listedTransactions.length > 0 ? (
                <TransactionList
                  transactions={listedTransactions}
                  uploadedTransactions={uploadedTransactions}
                  excludedCategories={excludedCategories}
                  onEdit={openEditor}
                />
              ) : (
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <p className="text-foreground/70">No transactions match.</p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="mt-4 text-foreground/70">No transactions in these dates.</p>
          )}
        </>
      )}
      {editedTransaction && (
        <EditTransactionDialog
          transaction={editedTransaction}
          uploaded={uploadedTransactions[editedTransaction.id]}
          categories={categories}
          onSave={saveTransaction}
          onReset={() => resetTransaction(editedTransaction.id)}
          onDelete={() => deleteTransaction(editedTransaction.id)}
          onClose={closeEditor}
        />
      )}
      <UndoDelete
        transaction={deletedTransaction}
        onUndo={undoDelete}
        onDismiss={dismissDelete}
      />
    </>
  );
}
