import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSavedData,
  loadBudgets,
  loadExcludedCategories,
  saveBudgets,
  saveExcludedCategories,
} from "@/src/app/bank-statement-customizer/_lib/savedData";

const EXCLUDED_KEY = "bank-statement-customizer:excluded-categories";
const BUDGETS_KEY = "bank-statement-customizer:budgets";

/** What the fake browser storage holds. */
let saved: Map<string, string>;

beforeEach(() => {
  saved = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Makes every use of browser storage fail. */
function blockStorage() {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
}

describe("excluded categories", () => {
  it("excludes Transfer on first use", () => {
    expect(loadExcludedCategories()).toEqual(["Transfer"]);
  });

  it.each([
    ["several names", ["Transfer", "Fun"]],
    ["the blank category", [""]],
    ["an empty list", []],
  ])("loads %s as saved", (_, categories) => {
    saveExcludedCategories(categories);
    expect(loadExcludedCategories()).toEqual(categories);
  });

  it.each([
    ["text that isn't JSON", "{oops"],
    ["an object", '{"a":1}'],
    ["a list with something other than text", '["Fun",1]'],
    ["null", "null"],
  ])("uses the default for %s", (_, text) => {
    saved.set(EXCLUDED_KEY, text);
    expect(loadExcludedCategories()).toEqual(["Transfer"]);
  });

  it("uses the default and doesn't fail when storage is blocked", () => {
    blockStorage();
    expect(() => saveExcludedCategories(["Fun"])).not.toThrow();
    expect(loadExcludedCategories()).toEqual(["Transfer"]);
  });

  it("uses the default and doesn't fail without storage", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(() => saveExcludedCategories(["Fun"])).not.toThrow();
    expect(loadExcludedCategories()).toEqual(["Transfer"]);
  });
});

describe("budgets", () => {
  it("has none on first use", () => {
    expect(loadBudgets()).toEqual([]);
  });

  it("loads budgets as saved, without changing the excluded categories", () => {
    const budgets = [
      { category: "Fuel", amount: 150050 },
      { category: "", amount: 0 },
    ];
    saveExcludedCategories(["Fun"]);
    saveBudgets(budgets);
    expect(loadBudgets()).toEqual(budgets);
    expect(loadExcludedCategories()).toEqual(["Fun"]);
  });

  it.each([
    ["text that isn't JSON", "{oops"],
    ["an object", '{"category":"Fuel","amount":1}'],
    ["a list of text", '["Fuel"]'],
    ["a list with null", "[null]"],
    ["a missing amount", '[{"category":"Fuel"}]'],
    ["a missing category", '[{"amount":1}]'],
    ["an amount as text", '[{"category":"Fuel","amount":"1"}]'],
    ["a negative amount", '[{"category":"Fuel","amount":-1}]'],
    ["part of a cent", '[{"category":"Fuel","amount":1.5}]'],
  ])("has none for %s", (_, text) => {
    saved.set(BUDGETS_KEY, text);
    expect(loadBudgets()).toEqual([]);
  });

  it("has none and doesn't fail when storage is blocked", () => {
    blockStorage();
    expect(() => saveBudgets([{ category: "Fuel", amount: 1 }])).not.toThrow();
    expect(loadBudgets()).toEqual([]);
  });
});

describe("clearSavedData", () => {
  it("removes the budgets and excluded categories, and nothing else", () => {
    saved.set("another-tool", "kept");
    saveBudgets([{ category: "Fuel", amount: 1 }]);
    saveExcludedCategories([]);
    clearSavedData();
    expect([...saved]).toEqual([["another-tool", "kept"]]);
    expect(loadBudgets()).toEqual([]);
    expect(loadExcludedCategories()).toEqual(["Transfer"]);
  });

  it("doesn't fail when nothing is saved or storage is blocked", () => {
    expect(clearSavedData).not.toThrow();
    blockStorage();
    expect(clearSavedData).not.toThrow();
  });
});
