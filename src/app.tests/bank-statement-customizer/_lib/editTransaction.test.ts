import { describe, expect, it } from "vitest";
import {
  applyEdit,
  getTransactionValues,
  isEdited,
  restoreTransaction,
} from "@/src/app/bank-statement-customizer/_lib/editTransaction";
import type {
  Transaction,
  TransactionValues,
} from "@/src/app/bank-statement-customizer/_lib/types";

const CATEGORIES = ["", "Fuel ", "Groceries", "groceries 2"];

/** Builds a made-up transaction. */
function build(values: Partial<Transaction> = {}): Transaction {
  return {
    id: 3,
    nr: 1,
    transactionDate: "2025-07-01T10:00",
    description: "Test Shop",
    category: "Groceries",
    moneyIn: null,
    moneyOut: -123456,
    fee: -150,
    ...values,
  };
}

/** Changes `values` in the form of `transaction` and applies them. */
function edit(
  transaction: Transaction,
  values: Partial<TransactionValues>,
  uploaded: Transaction = transaction
) {
  return applyEdit(transaction, uploaded, { ...getTransactionValues(transaction), ...values }, CATEGORIES);
}

describe("getTransactionValues", () => {
  it("gives plain amounts, and blank text for blank ones", () => {
    expect(getTransactionValues(build())).toEqual({
      description: "Test Shop",
      category: "Groceries",
      newCategory: null,
      moneyIn: "",
      moneyOut: "-1234.56",
      fee: "-1.50",
    });
  });

  it("shows a spaces-only category as blank", () => {
    expect(getTransactionValues(build({ category: "  " })).category).toBe("");
  });
});

describe("applyEdit", () => {
  it.each([
    ["the description", { description: "New Shop" }, { description: "New Shop" }],
    ["the category", { category: "Fuel " }, { category: "Fuel " }],
    ["money in, in exact cents", { moneyIn: "1.15" }, { moneyIn: 115 }],
    ["money out, in exact cents", { moneyOut: "-8.29" }, { moneyOut: -829 }],
    ["the fee, in exact cents", { fee: "-0.07" }, { fee: -7 }],
    ["blank amounts", { moneyOut: " ", fee: "" }, { moneyOut: null, fee: null }],
    ["zero amounts", { moneyIn: "0", moneyOut: "0", fee: "-0" }, { moneyIn: 0, moneyOut: 0, fee: 0 }],
  ])("changes %s and nothing else", (_, values, expected) => {
    expect(edit(build(), values)).toEqual({ ok: true, transaction: build(expected) });
  });

  it.each([
    ["a usual transaction", build()],
    ["a blank description", build({ description: " " })],
    ["a spaces-only category", build({ category: "  " })],
    ["a category with outer spaces", build({ category: " Fuel" })],
    ["wrong signs", build({ moneyIn: -100, moneyOut: 100, fee: 150 })],
  ])("keeps %s as it was when saved without changes", (_, transaction) => {
    expect(edit(transaction, {})).toEqual({ ok: true, transaction });
  });

  it.each([
    ["a blank description", { description: "  " }, { description: "blank-description" }],
    ["a blank new category", { newCategory: " " }, { newCategory: "blank-category" }],
    ["text", { moneyIn: "abc" }, { moneyIn: "invalid-amount" }],
    ["a thousands separator", { moneyOut: "-1 234.56" }, { moneyOut: "invalid-amount" }],
    ["a currency symbol", { fee: "R250" }, { fee: "invalid-amount" }],
    ["negative money in", { moneyIn: "-1" }, { moneyIn: "must-not-be-negative" }],
    ["positive money out", { moneyOut: "1" }, { moneyOut: "must-not-be-positive" }],
    ["a positive fee", { fee: "1" }, { fee: "must-not-be-positive" }],
    [
      "several values",
      { description: "", moneyIn: "x", moneyOut: "5" },
      {
        description: "blank-description",
        moneyIn: "invalid-amount",
        moneyOut: "must-not-be-positive",
      },
    ],
  ])("rejects %s", (_, values, errors) => {
    expect(edit(build(), values)).toEqual({ ok: false, errors });
  });

  it("accepts unusual uploaded values again after they were changed", () => {
    const uploaded = build({ description: " ", category: "  ", fee: 150 });
    const values = { description: " ", category: "", fee: "1.50" };
    expect(edit(build({ category: "Fuel ", fee: 0 }), values, uploaded)).toEqual({
      ok: true,
      transaction: uploaded,
    });
  });

  it("rejects a wrong sign that was changed", () => {
    expect(edit(build({ fee: 150 }), { fee: "1.51" })).toEqual({
      ok: false,
      errors: { fee: "must-not-be-positive" },
    });
  });

  it.each([
    ["an existing name in other capitals", " GROCERIES ", "Groceries"],
    ["an existing name without its outer spaces", "fuel", "Fuel "],
    ["a new name without outer spaces", "  Eating  Out ", "Eating  Out"],
    ["Salary in other capitals", " salary", "Salary"],
    ["Transfer in other capitals", "TRANSFER", "Transfer"],
  ])("saves %s", (_, newCategory, expected) => {
    const transaction = build({ category: "Other" });
    expect(edit(transaction, { newCategory })).toEqual({
      ok: true,
      transaction: { ...transaction, category: expected },
    });
  });

  it.each([
    ["Salary over the same name in other capitals", ["salary"], "Salary"],
    ["an existing Salary with outer spaces", ["salary", "Salary "], "Salary "],
  ])("uses %s", (_, categories, expected) => {
    const values = { ...getTransactionValues(build()), newCategory: "salary" };
    expect(applyEdit(build(), build(), values, categories)).toEqual({
      ok: true,
      transaction: build({ category: expected }),
    });
  });

  it("keeps the exact name of a picked category", () => {
    expect(edit(build(), { category: "salary" })).toEqual({
      ok: true,
      transaction: build({ category: "salary" }),
    });
  });
});

describe("isEdited", () => {
  it("is false for the same values", () => {
    expect(isEdited(build(), build())).toBe(false);
  });

  it.each([
    ["description", { description: "New Shop" }],
    ["category", { category: "Fun" }],
    ["money in", { moneyIn: 0 }],
    ["money out", { moneyOut: null }],
    ["fee", { fee: -151 }],
  ])("is true when the %s changed", (_, values) => {
    expect(isEdited(build(values), build())).toBe(true);
  });

  it("is false after editing back to the original values", () => {
    const uploaded = build({ category: "Groceries" });
    const changed = edit(uploaded, { category: "Fuel ", moneyOut: "-1" });
    if (!changed.ok) throw new Error("Rejected");
    const back = edit(changed.transaction, { category: "Groceries", moneyOut: "-1234.56" });
    if (!back.ok) throw new Error("Rejected");
    expect(isEdited(changed.transaction, uploaded)).toBe(true);
    expect(isEdited(back.transaction, uploaded)).toBe(false);
  });
});

describe("restoreTransaction", () => {
  const all = [0, 1, 2].map(id => build({ id }));

  it.each([
    ["start", 0],
    ["middle", 1],
    ["end", 2],
  ])("puts a transaction back at the %s", (_, index) => {
    const remaining = all.filter(transaction => transaction !== all[index]);
    expect(restoreTransaction(remaining, all[index])).toEqual(all);
  });

  it("puts a transaction back between others that are still deleted", () => {
    expect(restoreTransaction([all[2]], all[0])).toEqual([all[0], all[2]]);
  });

  it("puts a transaction back into an empty list", () => {
    expect(restoreTransaction([], all[1])).toEqual([all[1]]);
  });
});
