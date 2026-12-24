/** Short month names, January first. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Formats a date for display, e.g. `2025-06-26` as `26 Jun 2025`.
 * Works on the text alone, so the time zone can't shift it.
 */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

/** Formats a `transactionDate` for display, e.g. `2025-07-01T01:24` as `1 Jul 2025 01:24`. */
export function formatTransactionDate(transactionDate: string): string {
  const [date, time] = transactionDate.split("T");
  return `${formatDate(date)} ${time}`;
}

/** Formats cents for display, e.g. `-123456` as `-1 234.56`. Null gives blank text. */
export function formatCents(cents: number | null): string {
  if (cents === null) return "";
  const digits = String(Math.abs(cents)).padStart(3, "0");
  // Non-breaking spaces keep an amount on one line.
  const whole = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
  return `${cents < 0 ? "-" : ""}${whole}.${digits.slice(-2)}`;
}

/** Formats cents as in a Capitec file, e.g. `-123456` as `-1234.56`, to fill a text box. */
export function formatPlainCents(cents: number | null): string {
  return formatCents(cents).replace(/\u00a0/g, "");
}
