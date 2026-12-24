import { describe, expect, it } from "vitest";
import {
  getDatesError,
  getPeriodContaining,
  getSalaryPeriods,
  getStatementRange,
  getTotals,
  getTransactionsBetween,
} from "@/src/app/bank-statement-customizer/_lib/periods";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Builds a made-up transaction on `transactionDate`. */
function spend(transactionDate: string, values: Partial<Transaction> = {}): Transaction {
  return {
    id: 0,
    nr: 1,
    transactionDate,
    description: "Test Shop",
    category: "Groceries",
    moneyIn: null,
    moneyOut: -1000,
    fee: null,
    ...values,
  };
}

/** Builds a made-up salary payment on `transactionDate`. */
function salary(transactionDate: string, values: Partial<Transaction> = {}): Transaction {
  return spend(transactionDate, {
    description: "Test Employer",
    category: "Salary",
    moneyIn: 100000,
    moneyOut: null,
    ...values,
  });
}

/** Periods of a statement whose transactions are all as uploaded. */
function getUploadedPeriods(transactions: Transaction[]) {
  return getSalaryPeriods(transactions, getStatementRange(transactions));
}

describe("getStatementRange", () => {
  it("runs from the oldest to the newest transaction", () => {
    const transactions = [spend("2025-07-20T10:00"), spend("2025-07-05T10:00"), spend("2025-07-01T10:00")];
    expect(getStatementRange(transactions)).toEqual({ start: "2025-07-01", end: "2025-07-20" });
  });
});

describe("getSalaryPeriods", () => {
  const range = { start: "2025-06-01", end: "2025-07-31" };

  it("has one period without transactions", () => {
    expect(getSalaryPeriods([], range)).toEqual([{ ...range, kind: "whole-statement" }]);
  });

  it("covers a range wider than the transactions", () => {
    expect(getSalaryPeriods([spend("2025-06-20T10:00")], range)).toEqual([
      { ...range, kind: "whole-statement" },
    ]);
    expect(getSalaryPeriods([salary("2025-06-26T01:00")], range)).toEqual([
      { start: "2025-06-01", end: "2025-06-25", kind: "before-salary" },
      { start: "2025-06-26", end: "2025-07-31", kind: "salary" },
    ]);
  });

  it("uses the whole statement when there is no salary", () => {
    expect(getUploadedPeriods([spend("2025-07-20T10:00"), spend("2025-07-01T10:00")])).toEqual([
      { start: "2025-07-01", end: "2025-07-20", kind: "whole-statement" },
    ]);
  });

  it("has one period when the statement starts with its only salary", () => {
    expect(getUploadedPeriods([spend("2025-07-20T10:00"), salary("2025-06-26T01:00")])).toEqual([
      { start: "2025-06-26", end: "2025-07-20", kind: "salary" },
    ]);
  });

  it("ends each period the day before the next salary, oldest first", () => {
    const transactions = [
      spend("2025-08-30T10:00"),
      salary("2025-08-26T01:00"),
      salary("2025-07-25T01:00"),
      salary("2025-06-26T01:00"),
    ];
    expect(getUploadedPeriods(transactions)).toEqual([
      { start: "2025-06-26", end: "2025-07-24", kind: "salary" },
      { start: "2025-07-25", end: "2025-08-25", kind: "salary" },
      { start: "2025-08-26", end: "2025-08-30", kind: "salary" },
    ]);
  });

  it("starts one period for several salaries on the same day", () => {
    const transactions = [salary("2025-06-26T15:00"), salary("2025-06-26T01:00")];
    expect(getUploadedPeriods(transactions)).toEqual([
      { start: "2025-06-26", end: "2025-06-26", kind: "salary" },
    ]);
  });

  it("puts transactions before the first salary in their own period", () => {
    const transactions = [salary("2025-06-26T01:00"), spend("2025-06-03T10:00")];
    expect(getUploadedPeriods(transactions)).toEqual([
      { start: "2025-06-03", end: "2025-06-25", kind: "before-salary" },
      { start: "2025-06-26", end: "2025-06-26", kind: "salary" },
    ]);
  });

  it("keeps transactions earlier on the salary's day in the salary's period", () => {
    const transactions = [salary("2025-06-26T09:00"), spend("2025-06-26T00:30")];
    expect(getUploadedPeriods(transactions)).toEqual([
      { start: "2025-06-26", end: "2025-06-26", kind: "salary" },
    ]);
  });

  it.each([
    ["blank money in", { moneyIn: null, moneyOut: -5000 }],
    ["zero money in", { moneyIn: 0 }],
    ["negative money in", { moneyIn: -5000 }],
    ["another category", { category: "Salary Advance" }],
    ["different case", { category: "salary" }],
  ])("doesn't start a period on a row with %s", (_, values) => {
    expect(getUploadedPeriods([salary("2025-06-26T01:00", values)])).toEqual([
      { start: "2025-06-26", end: "2025-06-26", kind: "whole-statement" },
    ]);
  });

  it("ignores spaces around the category", () => {
    const [period] = getUploadedPeriods([salary("2025-06-26T01:00", { category: " Salary " })]);
    expect(period.kind).toBe("salary");
  });

  it.each([
    ["a month", "2025-07-01", "2025-06-30"],
    ["a year", "2026-01-01", "2025-12-31"],
    ["29 February", "2024-03-01", "2024-02-29"],
    ["a February without a 29th", "2025-03-01", "2025-02-28"],
  ])("ends a period correctly across %s", (_, nextSalary, end) => {
    const transactions = [salary(`${nextSalary}T01:00`), salary("2023-01-26T01:00")];
    expect(getUploadedPeriods(transactions)[0].end).toBe(end);
  });
});

describe("getPeriodContaining", () => {
  const range = { start: "2025-06-03", end: "2025-07-31" };
  const split = getSalaryPeriods([salary("2025-07-10T01:00"), salary("2025-06-26T01:00")], range);
  const merged = getSalaryPeriods([salary("2025-06-26T01:00")], range);

  it.each([
    ["the first date of a period", split, "2025-07-10", "2025-07-10"],
    ["the last date of a period", split, "2025-07-09", "2025-06-26"],
    ["the first date of the statement", split, "2025-06-03", "2025-06-03"],
    ["the last date of the statement", split, "2025-07-31", "2025-07-10"],
    ["a date whose period was merged into another", merged, "2025-07-10", "2025-06-26"],
  ])("finds the period for %s", (_, periods, date, start) => {
    expect(getPeriodContaining(periods, date).start).toBe(start);
  });

  it("finds the later part when a period splits at a date after its start", () => {
    expect(getPeriodContaining(merged, "2025-07-20").start).toBe("2025-06-26");
    expect(getPeriodContaining(split, "2025-07-20").start).toBe("2025-07-10");
  });
});

describe("getTransactionsBetween", () => {
  it("includes both dates in full and keeps the order", () => {
    const transactions = [
      spend("2025-07-25T00:00"),
      spend("2025-07-24T23:59"),
      spend("2025-07-01T12:00"),
      spend("2025-06-26T00:00"),
      spend("2025-06-25T23:59"),
    ];
    expect(getTransactionsBetween(transactions, "2025-06-26", "2025-07-24")).toEqual(
      transactions.slice(1, 4)
    );
  });
});

describe("getDatesError", () => {
  const range = { start: "2025-06-03", end: "2025-07-20" };

  it.each([
    ["the whole statement", "2025-06-03", "2025-07-20", null],
    ["a single day", "2025-07-01", "2025-07-01", null],
    ["a blank start", "", "2025-07-20", "blank-date"],
    ["a blank end", "2025-06-03", "", "blank-date"],
    ["a start before the statement", "2025-06-02", "2025-07-20", "outside-statement"],
    ["an end after the statement", "2025-06-03", "2025-07-21", "outside-statement"],
    ["a start after the statement", "2025-07-21", "2025-07-20", "outside-statement"],
    ["an end before the statement", "2025-06-03", "2025-06-02", "outside-statement"],
    ["a start after the end", "2025-07-02", "2025-07-01", "start-after-end"],
  ])("checks %s", (_, start, end, expected) => {
    expect(getDatesError(start, end, range)).toBe(expected);
  });
});

describe("getTotals", () => {
  it("adds up amounts, treating blanks as zero and not counting fees twice", () => {
    const transactions = [
      salary("2025-06-26T01:00"),
      spend("2025-06-27T10:00", { moneyOut: -2550, fee: -150 }),
      spend("2025-06-28T10:00", { moneyOut: -1000 }),
    ];
    expect(getTotals(transactions)).toEqual({
      moneyIn: 100000,
      moneyOut: -3550,
      fees: -150,
      net: 96450,
    });
  });

  it("is zero without transactions", () => {
    expect(getTotals([])).toEqual({ moneyIn: 0, moneyOut: 0, fees: 0, net: 0 });
  });
});
