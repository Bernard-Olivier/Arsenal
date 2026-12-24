import { describe, expect, it } from "vitest";
import { parseStatement } from "@/src/app/bank-statement-customizer/_lib/parseStatement";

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
const HEADER = COLUMNS.join(",");

/** Builds a made-up row; `values` replaces cells by column name. */
function row(values: Record<string, string> = {}, separator = ","): string {
  const cells: Record<string, string> = {
    Nr: "1",
    Account: "0000000000",
    "Posting Date": "2025-07-02",
    "Transaction Date": "2025-07-01 13:24",
    Description: "Test Shop",
    "Original Description": "TEST SHOP 001",
    "Parent Category": "Food",
    Category: "Groceries",
    "Money In": "",
    "Money Out": "-1234.56",
    Fee: "",
    Balance: "5000.00",
    ...values,
  };
  return COLUMNS.map(name => cells[name]).join(separator);
}

/** Parses text that must be valid and returns its transactions. */
function parseValid(text: string) {
  const result = parseStatement(text);
  if (!result.ok) throw new Error(`Rejected: ${JSON.stringify(result.error)}`);
  return result.transactions;
}

const EXPECTED = {
  id: 0,
  nr: 1,
  transactionDate: "2025-07-01T13:24",
  description: "Test Shop",
  category: "Groceries",
  moneyIn: null,
  moneyOut: -123456,
  fee: null,
};

describe("parseStatement", () => {
  it.each([
    ["comma", ","],
    ["semicolon", ";"],
    ["tab", "\t"],
  ])("parses a %s separated file and keeps only the needed columns", (_name, separator) => {
    const text = `${COLUMNS.join(separator)}\n${row({}, separator)}\n`;
    expect(parseValid(text)).toEqual([EXPECTED]);
  });

  it("parses quoted fields holding separators, quotes and line breaks", () => {
    const text = `${HEADER}\n${row({ Description: '"Shop, ""A""\nBranch"' })}`;
    expect(parseValid(text)[0].description).toBe('Shop, "A"\nBranch');
  });

  it("accepts a BOM, CRLF and blank lines", () => {
    expect(parseValid(`\uFEFF${HEADER}\r\n${row()}\r\n\r\n`)).toEqual([EXPECTED]);
  });

  it("accepts a BOM before a quoted header", () => {
    const header = COLUMNS.map(name => `"${name}"`).join(",");
    expect(parseValid(`\uFEFF${header}\n${row()}`)).toEqual([EXPECTED]);
  });

  it("pads a single-digit hour", () => {
    const text = `${HEADER}\n${row({ "Transaction Date": "2025-07-01 1:24" })}`;
    expect(parseValid(text)[0].transactionDate).toBe("2025-07-01T01:24");
  });

  it("converts amounts to exact cents", () => {
    const text = `${HEADER}\n${row({ "Money In": "1.15", "Money Out": "-8.29", Fee: "-0.07" })}`;
    expect(parseValid(text)[0]).toMatchObject({ moneyIn: 115, moneyOut: -829, fee: -7 });
  });

  it("converts negative zero to zero", () => {
    const text = `${HEADER}\n${row({ Fee: "-0.00" })}`;
    expect(parseValid(text)[0].fee).toBe(0);
  });

  it("returns null for blank amounts", () => {
    const text = `${HEADER}\n${row({ "Money Out": " " })}`;
    expect(parseValid(text)[0]).toMatchObject({ moneyIn: null, moneyOut: null, fee: null });
  });

  it("sorts by newest transaction date, then highest nr", () => {
    const text = [
      HEADER,
      row({ Nr: "1", "Transaction Date": "2025-07-01 9:00" }),
      row({ Nr: "9", "Transaction Date": "2025-07-01 10:00" }),
      row({ Nr: "10", "Transaction Date": "2025-07-01 10:00" }),
      row({ Nr: "2", "Transaction Date": "2025-07-03 0:05" }),
    ].join("\n");
    expect(parseValid(text).map(transaction => transaction.nr)).toEqual([2, 10, 9, 1]);
    expect(parseValid(text).map(transaction => transaction.id)).toEqual([0, 1, 2, 3]);
  });

  it.each([
    ["an empty file", ""],
    ["other text", "hello world"],
    ["a missing column", COLUMNS.slice(0, -1).join(",")],
    ["an extra column", `${HEADER},Extra`],
    ["columns in another order", [...COLUMNS].reverse().join(",")],
    ["an unsupported separator", COLUMNS.join("|")],
  ])("rejects %s as a wrong header", (_name, text) => {
    expect(parseStatement(`${text}\n${row()}`)).toEqual({
      ok: false,
      error: { code: "wrong-header" },
    });
  });

  it("rejects a file with no transactions", () => {
    const expected = { ok: false, error: { code: "no-transactions" } };
    expect(parseStatement(HEADER)).toEqual(expected);
    expect(parseStatement(`${HEADER}\r\n\r\n`)).toEqual(expected);
  });

  it.each([
    ["too few columns", "1,2,3"],
    ["too many columns", `${row()},extra`],
    ["a non-numeric nr", row({ Nr: "x" })],
    ["a date without a time", row({ "Transaction Date": "2025-07-01" })],
    ["an impossible date", row({ "Transaction Date": "2025-02-30 10:00" })],
    ["an impossible time", row({ "Transaction Date": "2025-07-01 25:00" })],
    ["a currency symbol", row({ "Money In": "R10.00" })],
    ["a thousands separator", row({ "Money In": '"1,234.56"' })],
    ["a decimal comma", row({ "Money In": '"10,50"' })],
    ["an amount too large to hold exactly", row({ "Money In": "99999999999999999" })],
    ["an unclosed quote", row({ Balance: '"5000.00' })],
  ])("rejects a row with %s by line number", (_name, badRow) => {
    expect(parseStatement([HEADER, row(), badRow, row()].join("\n"))).toEqual({
      ok: false,
      error: { code: "bad-row", line: 3 },
    });
  });

  it("counts blank lines and line breaks inside quotes in the line number", () => {
    const text = [HEADER, row({ Description: '"Two\r\nlines"' }), "", row({ Nr: "x" })].join("\r\n");
    expect(parseStatement(text)).toEqual({ ok: false, error: { code: "bad-row", line: 5 } });
  });
});
