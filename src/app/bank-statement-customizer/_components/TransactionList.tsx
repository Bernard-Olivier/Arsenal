import { formatCents, formatTransactionDate } from "@/src/app/bank-statement-customizer/_lib/format";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `TransactionList`. */
type TransactionListProps = {
  /** Transactions in the order to show them. */
  transactions: Transaction[];
};

/** Transactions as a table on wide screens and as cards on a phone. */
export function TransactionList({ transactions }: TransactionListProps) {
  return (
    <>
      <table className="mt-4 hidden w-full text-left text-sm md:table">
        <thead className="text-foreground/70">
          <tr className="border-b border-card-border">
            <th scope="col" className="py-2 pr-4 font-medium">Date</th>
            <th scope="col" className="py-2 pr-4 font-medium">Description</th>
            <th scope="col" className="py-2 pr-4 font-medium">Category</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Money in</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Money out</th>
            <th scope="col" className="py-2 text-right font-medium">Fee</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction, index) => (
            <tr key={index} className="border-b border-card-border align-top">
              <td className="whitespace-nowrap py-2 pr-4 tabular-nums">
                {formatTransactionDate(transaction.transactionDate)}
              </td>
              <td className="wrap-anywhere py-2 pr-4">{transaction.description}</td>
              <td className="wrap-anywhere py-2 pr-4">{transaction.category}</td>
              <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                {formatCents(transaction.moneyIn)}
              </td>
              <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                {formatCents(transaction.moneyOut)}
              </td>
              <td className="whitespace-nowrap py-2 text-right tabular-nums">
                {formatCents(transaction.fee)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-4 flex flex-col gap-2 md:hidden">
        {transactions.map((transaction, index) => (
          <li key={index} className="rounded-lg border border-card-border bg-card p-3">
            <p className="wrap-anywhere">{transaction.description}</p>
            <p className="wrap-anywhere text-sm text-foreground/70">
              {formatTransactionDate(transaction.transactionDate)}
              {transaction.category && ` · ${transaction.category}`}
            </p>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <CardAmount label="Money in" cents={transaction.moneyIn} />
              <CardAmount label="Money out" cents={transaction.moneyOut} />
              <CardAmount label="Fee" cents={transaction.fee} />
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Props for `CardAmount`. */
type CardAmountProps = {
  /** Name of the amount. */
  label: string;
  /** Amount in cents, null when blank. */
  cents: number | null;
};

/** One labelled amount on a phone card. */
function CardAmount({ label, cents }: CardAmountProps) {
  return (
    <div>
      <dt className="text-foreground/70">{label}</dt>
      <dd className="tabular-nums">{formatCents(cents)}</dd>
    </div>
  );
}
