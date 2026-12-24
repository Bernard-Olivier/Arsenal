import { describe, expect, it } from "vitest";
import {
  formatCents,
  formatDate,
  formatPlainCents,
  formatTransactionDate,
} from "@/src/app/bank-statement-customizer/_lib/format";

describe("formatDate", () => {
  it.each([
    ["2025-06-26", "26 Jun 2025"],
    ["2025-01-01", "1 Jan 2025"],
    ["2024-02-29", "29 Feb 2024"],
  ])("formats %s", (date, expected) => {
    expect(formatDate(date)).toBe(expected);
  });
});

describe("formatTransactionDate", () => {
  it.each([
    ["2025-07-01T01:24", "1 Jul 2025 01:24"],
    ["2025-01-31T00:00", "31 Jan 2025 00:00"],
    ["2025-12-26T23:59", "26 Dec 2025 23:59"],
  ])("formats %s", (transactionDate, expected) => {
    expect(formatTransactionDate(transactionDate)).toBe(expected);
  });
});

describe("formatCents", () => {
  it.each([
    [0, "0.00"],
    [5, "0.05"],
    [-7, "-0.07"],
    [-1050, "-10.50"],
    [99999, "999.99"],
    [-123456, "-1\u00a0234.56"],
    [123456789, "1\u00a0234\u00a0567.89"],
  ])("formats %i cents", (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });

  it("leaves a blank amount blank", () => {
    expect(formatCents(null)).toBe("");
  });
});

describe("formatPlainCents", () => {
  it.each([
    [-123456789, "-1234567.89"],
    [0, "0.00"],
    [null, ""],
  ])("formats %s cents", (cents, expected) => {
    expect(formatPlainCents(cents)).toBe(expected);
  });
});
