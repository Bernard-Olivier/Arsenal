import { formatCents } from "@/src/app/bank-statement-customizer/_lib/format";
import { getTotals } from "@/src/app/bank-statement-customizer/_lib/periods";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `PeriodTotals`. */
type PeriodTotalsProps = {
  /** Transactions to add up. */
  transactions: Transaction[];
};

/** Money in, money out, fees and net for the given transactions. */
export function PeriodTotals({ transactions }: PeriodTotalsProps) {
  const totals = getTotals(transactions);

  return (
    <dl className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
      <Total label="Money in" cents={totals.moneyIn} />
      <Total label="Money out" cents={totals.moneyOut} />
      <Total label="Fees" note="Included in money out" cents={totals.fees} />
      <Total label="Net" cents={totals.net} />
    </dl>
  );
}

/** Props for `Total`. */
type TotalProps = {
  /** Name of the total. */
  label: string;
  /** Extra explanation below the amount. */
  note?: string;
  /** Total in cents. */
  cents: number;
};

/** One labelled total. */
function Total({ label, note, cents }: TotalProps) {
  return (
    <div className="rounded-lg border border-card-border bg-card p-3">
      <dt className="text-sm text-foreground/70">{label}</dt>
      <dd className="text-lg font-medium tabular-nums">{formatCents(cents)}</dd>
      {note && <dd className="text-xs text-foreground/70">{note}</dd>}
    </div>
  );
}
