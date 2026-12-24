import { describe, expect, it } from "vitest";
import {
  filterTransactions,
  getCategories,
  getCategory,
  getCategoryName,
  getCategoryTotals,
  getIncludedTransactions,
} from "@/src/app/bank-statement-customizer/_lib/categories";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Builds a made-up transaction in `category`. */
function spend(category: string, values: Partial<Transaction> = {}): Transaction {
  return {
    id: 0,
    nr: 1,
    transactionDate: "2025-07-01T10:00",
    description: "Test Shop",
    category,
    moneyIn: null,
    moneyOut: -1000,
    fee: null,
    ...values,
  };
}

describe("getCategory", () => {
  it.each([
    ["Groceries", "Groceries"],
    [" Groceries ", " Groceries "],
    ["", ""],
    ["   ", ""],
    [" Transfer ", "Transfer"],
  ])("reads %j as %j", (category, expected) => {
    expect(getCategory(spend(category))).toBe(expected);
  });
});

describe("getCategoryName", () => {
  it("shows a blank category as Uncategorised and others as they are", () => {
    expect(getCategoryName("")).toBe("Uncategorised");
    expect(getCategoryName("Eating Out")).toBe("Eating Out");
  });
});

describe("getCategories", () => {
  it("lists each category once, by the name shown", () => {
    const transactions = ["Vehicle", "", "Fuel", " ", "Vehicle", "Fuel "].map(name => spend(name));
    const categories = getCategories(transactions, []);
    expect(categories).toHaveLength(4);
    expect(categories.slice(0, 2).sort()).toEqual(["Fuel", "Fuel "]);
    expect(categories.slice(2)).toEqual(["", "Vehicle"]);
  });

  it("includes categories that only have a budget", () => {
    const budgets = ["Fuel", "Rent", ""].map(category => ({ category, amount: 100 }));
    expect(getCategories([spend("Vehicle"), spend("Fuel")], budgets)).toEqual([
      "Fuel",
      "Rent",
      "",
      "Vehicle",
    ]);
  });
});

describe("getCategoryTotals", () => {
  it("is empty without transactions", () => {
    expect(getCategoryTotals([], [])).toEqual([]);
  });

  it("adds up money in and out, treating blanks as zero and not counting fees twice", () => {
    const transactions = [
      spend("Clothing", { moneyOut: -5000, fee: -100 }),
      spend("Clothing", { moneyIn: 2000, moneyOut: null }),
      spend("Clothing", { moneyOut: null }),
    ];
    expect(getCategoryTotals(transactions, [])).toEqual([
      { category: "Clothing", net: -3000, count: 3 },
    ]);
  });

  it("sorts by lowest net, then by name", () => {
    const transactions = [
      spend("Salary", { moneyIn: 100000, moneyOut: null }),
      spend("Vehicle"),
      spend(""),
      spend("Fuel"),
      spend("Rent", { moneyOut: -9000 }),
    ];
    expect(getCategoryTotals(transactions, []).map(({ category }) => category)).toEqual([
      "Rent",
      "Fuel",
      "",
      "Vehicle",
      "Salary",
    ]);
  });

  it("groups blank and spaces-only categories, apart from one named Uncategorised", () => {
    const transactions = [spend(""), spend("  "), spend("Uncategorised", { moneyOut: -1 })];
    expect(getCategoryTotals(transactions, [])).toEqual([
      { category: "", net: -2000, count: 2 },
      { category: "Uncategorised", net: -1, count: 1 },
    ]);
  });

  it("lists categories without transactions once each, in the same order", () => {
    const transactions = [
      spend("Fuel"),
      spend("Salary", { moneyIn: 5000, moneyOut: null }),
      spend("Refunds", { moneyIn: 1000 }),
    ];
    expect(getCategoryTotals(transactions, ["Vehicle", "Fuel", "", "Salary"])).toEqual([
      { category: "Fuel", net: -1000, count: 1 },
      { category: "Refunds", net: 0, count: 1 },
      { category: "", net: 0, count: 0 },
      { category: "Vehicle", net: 0, count: 0 },
      { category: "Salary", net: 5000, count: 1 },
    ]);
  });

  it("keeps names exactly as in the file", () => {
    const names = getCategoryTotals([spend("Fuel"), spend("fuel"), spend("Fuel ")], []).map(
      ({ category }) => category
    );
    expect(names).toHaveLength(3);
    expect(new Set(names)).toEqual(new Set(["Fuel", "fuel", "Fuel "]));
  });
});

describe("filterTransactions", () => {
  const transactions = [
    spend("Groceries", { description: "Corner Shop" }),
    spend("  ", { description: "SHOP online" }),
    spend("Groceries", { description: "Test Market" }),
    spend("", { description: "Test  Cafe" }),
  ];

  it.each([
    ["everything without filters", null, "", [0, 1, 2, 3]],
    ["one category", "Groceries", "", [0, 2]],
    ["the blank category", "", "", [1, 3]],
    ["part of a description, ignoring case", null, "sHoP", [0, 1]],
    ["text with outer spaces", null, "  test ", [2, 3]],
    ["text with an inner space", null, "r s", [0]],
    ["a description with repeated spaces", null, "test cafe", [3]],
    ["text with repeated spaces", null, "corner  shop", [0]],
    ["everything when the search holds only spaces", null, "   ", [0, 1, 2, 3]],
    ["a category and text together", "Groceries", "shop", [0]],
    ["nothing when the text doesn't match", null, "bakery", []],
    ["nothing when the category doesn't match", "groceries", "", []],
  ])("finds %s", (_, category, search, expected) => {
    expect(filterTransactions(transactions, category, search)).toEqual(
      expected.map(index => transactions[index])
    );
  });
});

describe("getIncludedTransactions", () => {
  it("excludes `Transfer` with outer spaces", () => {
    expect(getIncludedTransactions([spend("Transfer ")], ["Transfer"])).toEqual([]);
  });

  const transactions = [spend("Fun"), spend(" "), spend("Transfer"), spend("transfer"), spend("")];

  it.each([
    ["everything when nothing is excluded", [], [0, 1, 2, 3, 4]],
    ["everything except the exact name", ["Transfer"], [0, 1, 3, 4]],
    ["everything except the blank category", [""], [0, 2, 3]],
    ["nothing when all are excluded", ["Fun", "", "Transfer", "transfer"], []],
  ])("keeps %s", (_, excluded, expected) => {
    expect(getIncludedTransactions(transactions, excluded)).toEqual(
      expected.map(index => transactions[index])
    );
  });
});
