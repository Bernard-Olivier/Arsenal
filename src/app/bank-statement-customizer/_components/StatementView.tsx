"use client";

import { useEffect } from "react";
import { getErrorMessage } from "@/src/app/bank-statement-customizer/_lib/errorMessages";
import { useStatementStore } from "../store";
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
          <TransactionList transactions={transactions} />
        </>
      )}
    </>
  );
}
