import { SALARY_CATEGORY } from "./categories";
import type { DatesError, Period, PeriodTotals, StatementRange, Transaction } from "./types";

/**
 * Returns the dates a statement covers.
 * @param transactions Transactions as uploaded, newest first. At least one.
 */
export function getStatementRange(transactions: Transaction[]): StatementRange {
  return { start: getDate(transactions[transactions.length - 1]), end: getDate(transactions[0]) };
}

/**
 * Splits a statement into periods that each run from one salary to the day before the next.
 * @param transactions Transactions within `range`, newest first. May be empty.
 * @param range Dates the periods cover together.
 * @returns Periods, oldest first. At least one.
 */
export function getSalaryPeriods(transactions: Transaction[], range: StatementRange): Period[] {
  const salaryDates = [...new Set(transactions.filter(isSalary).map(getDate))].sort();
  if (salaryDates.length === 0) {
    return [{ ...range, kind: "whole-statement" }];
  }

  const periods: Period[] = salaryDates.map((start, index) => ({
    start,
    end: index + 1 < salaryDates.length ? getDayBefore(salaryDates[index + 1]) : range.end,
    kind: "salary",
  }));
  if (range.start < salaryDates[0]) {
    periods.unshift({
      start: range.start,
      end: getDayBefore(salaryDates[0]),
      kind: "before-salary",
    });
  }
  return periods;
}

/**
 * Returns the period that contains `date`.
 * @param periods Periods of the statement, oldest first. At least one.
 * @param date A date within the statement.
 */
export function getPeriodContaining(periods: Period[], date: string): Period {
  return periods.find(({ start, end }) => date >= start && date <= end) ?? periods[0];
}

/** Returns the transactions from `start` to `end`, both inclusive, in their original order. */
export function getTransactionsBetween(
  transactions: Transaction[],
  start: string,
  end: string
): Transaction[] {
  return transactions.filter(transaction => {
    const date = getDate(transaction);
    return date >= start && date <= end;
  });
}

/**
 * Checks dates chosen by the user.
 * @param range Dates the statement covers.
 * @returns Why the dates can't be used, or null when they can.
 */
export function getDatesError(
  start: string,
  end: string,
  range: StatementRange
): DatesError | null {
  if (start === "" || end === "") return "blank-date";
  if ([start, end].some(date => date < range.start || date > range.end)) {
    return "outside-statement";
  }
  return start > end ? "start-after-end" : null;
}

/** Adds up the transactions. Fees aren't added to `net`, because `moneyOut` includes them. */
export function getTotals(transactions: Transaction[]): PeriodTotals {
  const totals: PeriodTotals = { moneyIn: 0, moneyOut: 0, fees: 0, net: 0 };
  for (const { moneyIn, moneyOut, fee } of transactions) {
    totals.moneyIn += moneyIn ?? 0;
    totals.moneyOut += moneyOut ?? 0;
    totals.fees += fee ?? 0;
  }
  totals.net = totals.moneyIn + totals.moneyOut;
  return totals;
}

/** True for a `Salary` transaction with money in. */
function isSalary(transaction: Transaction): boolean {
  return transaction.category.trim() === SALARY_CATEGORY && (transaction.moneyIn ?? 0) > 0;
}

/** Date part of a transaction's `transactionDate`, e.g. `2025-06-26`. */
function getDate(transaction: Transaction): string {
  return transaction.transactionDate.slice(0, 10);
}

/** The day before `date`. Worked out in UTC, so the time zone can't shift it. */
function getDayBefore(date: string): string {
  const day = new Date(`${date}T00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
