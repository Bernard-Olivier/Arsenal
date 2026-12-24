import { describe, expect, it } from "vitest";
import {
  compareWithBudget,
  parseBudgetAmount,
} from "@/src/app/bank-statement-customizer/_lib/budgets";

describe("parseBudgetAmount", () => {
  it.each([
    ["1500", 150000],
    [" 8.29 ", 829],
    ["1500,50", 150050],
    ["0", 0],
    ["-0", 0],
    ["", "blank-amount"],
    ["  ", "blank-amount"],
    ["-1", "negative-amount"],
    ["abc", "invalid-amount"],
    ["1 500", "invalid-amount"],
    ["R1500", "invalid-amount"],
    ["1.234", "invalid-amount"],
    ["1,500", "invalid-amount"],
    ["1,500.50", "invalid-amount"],
  ])("reads %j as %j", (text, expected) => {
    expect(parseBudgetAmount(text)).toBe(expected);
  });
});

describe("compareWithBudget", () => {
  it.each([
    ["under budget", -3000, 5000, { spent: 3000, remaining: 2000 }],
    ["exactly on budget", -5000, 5000, { spent: 5000, remaining: 0 }],
    ["over budget", -5001, 5000, { spent: 5001, remaining: -1 }],
    ["a zero budget with spending", -1, 0, { spent: 1, remaining: -1 }],
    ["a zero budget without spending", 0, 0, { spent: 0, remaining: 0 }],
    ["no spending", 0, 5000, { spent: 0, remaining: 5000 }],
    ["refunds beyond the spending", 2000, 5000, { spent: 0, remaining: 5000 }],
  ])("compares %s", (_, net, amount, expected) => {
    expect(compareWithBudget(net, amount)).toEqual(expected);
  });

  it("takes refunds below the spending off what was spent", () => {
    const moneyOut = -3000;
    const refund = 1000;
    expect(compareWithBudget(moneyOut + refund, 5000)).toEqual({ spent: 2000, remaining: 3000 });
  });
});
