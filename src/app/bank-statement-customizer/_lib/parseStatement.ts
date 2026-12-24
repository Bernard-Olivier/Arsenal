import Papa from "papaparse";
import type { StatementResult, Transaction } from "./types";

/** Capitec export columns, in file order. */
const COLUMNS = [
  "Nr",
  "Account",
  "Posting Date",
  "Transaction Date",
  "Description",
  "Original Description",
  "Parent Category",
  "Category",
  "Money In",
  "Money Out",
  "Fee",
  "Balance",
];

/** Separators a Capitec export may use. */
const SEPARATORS = [",", ";", "\t"];

/**
 * Parses a Capitec CSV export. One bad row rejects the whole file.
 * @param text Full contents of the file.
 * @returns Transactions sorted newest first, or the reason the file was rejected.
 */
export function parseStatement(text: string): StatementResult {
  const normalised = text.replace(/\r\n?/g, "\n");
  const separator = SEPARATORS.find(candidate => hasCapitecHeader(normalised, candidate));
  if (!separator) return { ok: false, error: { code: "wrong-header" } };

  const { data: rows, errors } = Papa.parse<string[]>(normalised, {
    delimiter: separator,
    newline: "\n",
  });
  const malformedRows = new Set(errors.map(error => error.row));

  const transactions: Omit<Transaction, "id">[] = [];
  let line = 1;
  for (const [index, row] of rows.entries()) {
    const isMalformed = malformedRows.has(index);
    const isBlank = !isMalformed && row.length === 1 && row[0].trim() === "";
    if (index > 0 && !isBlank) {
      const transaction = isMalformed ? null : parseRow(row);
      if (!transaction) return { ok: false, error: { code: "bad-row", line } };
      transactions.push(transaction);
    }
    // A quoted field can span lines, so a row's index isn't its line number.
    line += row.join("").split("\n").length;
  }

  if (transactions.length === 0) return { ok: false, error: { code: "no-transactions" } };
  const sorted = transactions.sort(compareNewestFirst);
  return { ok: true, transactions: sorted.map((transaction, id) => ({ id, ...transaction })) };
}

/** True when the first row, split by `separator`, is exactly the Capitec columns. */
function hasCapitecHeader(text: string, separator: string): boolean {
  const { data } = Papa.parse<string[]>(text, { delimiter: separator, newline: "\n", preview: 1 });
  const header = data[0] ?? [];
  return (
    header.length === COLUMNS.length &&
    header.every((name, index) => name.trim() === COLUMNS[index])
  );
}

/** Converts one row to a `Transaction` without its `id`, or null when any value in it is invalid. */
function parseRow(row: string[]): Omit<Transaction, "id"> | null {
  if (row.length !== COLUMNS.length) return null;
  const [nr, , , date, description, , , category, moneyIn, moneyOut, fee] = row;

  const transactionDate = parseTransactionDate(date);
  const amounts = [moneyIn, moneyOut, fee].map(parseCents);
  if (!/^\d+$/.test(nr.trim()) || !transactionDate || amounts.includes(undefined)) return null;

  const [moneyInCents, moneyOutCents, feeCents] = amounts as (number | null)[];
  return {
    nr: Number(nr),
    transactionDate,
    description,
    category,
    moneyIn: moneyInCents,
    moneyOut: moneyOutCents,
    fee: feeCents,
  };
}

/**
 * Converts `2025-07-01 1:24` to `2025-07-01T01:24`.
 * @returns Null when the text isn't a real date and time.
 */
function parseTransactionDate(text: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [, day, hour, minute] = match;
  const result = `${day}T${hour.padStart(2, "0")}:${minute}`;

  // Read as UTC only to reject impossible dates, which either fail or roll over (2025-02-30).
  const parsed = new Date(`${result}Z`);
  const isReal = !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(result);
  return isReal ? result : null;
}

/**
 * Converts `-1234.56` to `-123456`. Currency symbols and thousands separators aren't accepted.
 * @returns Null when blank, undefined when invalid or too large to hold exactly.
 */
export function parseCents(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) return undefined;
  // `+ 0` turns -0 into 0.
  const cents = Math.round(Number(trimmed) * 100) + 0;
  return Number.isSafeInteger(cents) ? cents : undefined;
}

/** Sorts by newest `transactionDate`, then highest `nr`. */
function compareNewestFirst(
  a: Omit<Transaction, "id">,
  b: Omit<Transaction, "id">
): number {
  if (a.transactionDate === b.transactionDate) return b.nr - a.nr;
  return a.transactionDate < b.transactionDate ? 1 : -1;
}
