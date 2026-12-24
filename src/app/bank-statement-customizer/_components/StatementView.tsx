"use client";

import { useEffect } from "react";
import {
  getDatesErrorMessage,
  getErrorMessage,
} from "@/src/app/bank-statement-customizer/_lib/errorMessages";
import {
  getDatesError,
  getSalaryPeriods,
  getTransactionsBetween,
} from "@/src/app/bank-statement-customizer/_lib/periods";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";
import { useStatementStore } from "../store";
import { PeriodPicker } from "./PeriodPicker";
import { PeriodTotals } from "./PeriodTotals";
import { StatementUpload } from "./StatementUpload";
import { TransactionList } from "./TransactionList";

/** Statement upload with the loaded statement, or the error, below it. */
export default function StatementView() {
  /** Statement state and actions from the Zustand store. */
  const { transactions, error, loadFiles, clear } = useStatementStore();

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

      {transactions && (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-medium">Transactions</h2>
            <button
              type="button"
              onClick={clear}
              className="rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30"
            >
              Clear
            </button>
          </div>
          <StatementPeriod transactions={transactions} />
        </>
      )}
    </>
  );
}

/** Props for `StatementPeriod`. */
type StatementPeriodProps = {
  /** All transactions of the statement, newest first. At least one. */
  transactions: Transaction[];
};

/** The selected period or the user's own dates, with their totals and transactions. */
function StatementPeriod({ transactions }: StatementPeriodProps) {
  /** Period selection from the Zustand store. */
  const { selectedPeriodStart, ownDates, selectPeriod, setOwnDates } = useStatementStore();

  const periods = getSalaryPeriods(transactions);
  const period =
    periods.find(({ start }) => start === selectedPeriodStart) ?? periods[periods.length - 1];
  const { start, end } = ownDates ?? period;
  const datesError = ownDates && getDatesError(start, end, transactions);
  const periodTransactions = getTransactionsBetween(transactions, start, end);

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
          <PeriodTotals transactions={periodTransactions} />
          {periodTransactions.length > 0 ? (
            <TransactionList transactions={periodTransactions} />
          ) : (
            <p className="mt-4 text-foreground/70">No transactions in these dates.</p>
          )}
        </>
      )}
    </>
  );
}
