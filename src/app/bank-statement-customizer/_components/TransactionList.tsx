import {
  getCategory,
  getCategoryName,
} from "@/src/app/bank-statement-customizer/_lib/categories";
import { isEdited } from "@/src/app/bank-statement-customizer/_lib/editTransaction";
import { formatCents, formatTransactionDate } from "@/src/app/bank-statement-customizer/_lib/format";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `TransactionList`. */
type TransactionListProps = {
  /** Transactions in the order to show them. */
  transactions: Transaction[];
  /** All transactions as they were uploaded, where each one's position is its `id`. */
  uploadedTransactions: Transaction[];
  /** Categories left out of the totals. */
  excludedCategories: string[];
  /** Called with the `id` of the transaction to edit. */
  onEdit: (id: number) => void;
};

/** Transactions as a table on wide screens and as cards on a phone. */
export function TransactionList({
  transactions,
  uploadedTransactions,
  excludedCategories,
  onEdit,
}: TransactionListProps) {
  /** True when the transaction isn't in the totals. */
  function isExcluded(transaction: Transaction): boolean {
    return excludedCategories.includes(getCategory(transaction));
  }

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
            <th scope="col" className="py-2 pr-4 text-right font-medium">Fee</th>
            <th scope="col" className="py-2"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {transactions.map(transaction => (
            <tr
              key={transaction.id}
              className={`border-b border-card-border align-top ${isExcluded(transaction) ? "text-foreground/60" : ""}`}
            >
              <td className="whitespace-nowrap py-2 pr-4 tabular-nums">
                {formatTransactionDate(transaction.transactionDate)}
              </td>
              <td className="wrap-anywhere py-2 pr-4">
                {transaction.description}
                {isEdited(transaction, uploadedTransactions[transaction.id]) && <EditedLabel />}
              </td>
              <td className="wrap-anywhere py-2 pr-4">
                {getCategoryName(getCategory(transaction))}
                {isExcluded(transaction) && <NotInTotals />}
              </td>
              <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                {formatCents(transaction.moneyIn)}
              </td>
              <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                {formatCents(transaction.moneyOut)}
              </td>
              <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                {formatCents(transaction.fee)}
              </td>
              <td className="py-1 text-right">
                <EditButton transaction={transaction} onEdit={onEdit} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-4 flex flex-col gap-2 md:hidden">
        {transactions.map(transaction => (
          <li
            key={transaction.id}
            className={`rounded-lg border border-card-border bg-card p-3 ${isExcluded(transaction) ? "[&_dl]:opacity-60 [&_p]:opacity-60" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 wrap-anywhere">
                {transaction.description}
                {isEdited(transaction, uploadedTransactions[transaction.id]) && <EditedLabel />}
              </p>
              <EditButton transaction={transaction} onEdit={onEdit} />
            </div>
            <p className="wrap-anywhere text-sm text-foreground/70">
              {formatTransactionDate(transaction.transactionDate)} ·{" "}
              {getCategoryName(getCategory(transaction))}
              {isExcluded(transaction) && <NotInTotals />}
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

/** Tells screen readers what dimming shows. */
function NotInTotals() {
  return <span className="sr-only">, not in the totals</span>;
}

/** Marks a transaction that differs from the uploaded one. */
function EditedLabel() {
  return (
    <>
      {" "}
      <span className="inline-block rounded border border-card-border px-1.5 text-xs text-foreground/70">
        Edited
      </span>
    </>
  );
}

/** Props for `EditButton`. */
type EditButtonProps = {
  /** Transaction to edit. */
  transaction: Transaction;
  /** Called with the transaction's `id`. */
  onEdit: (id: number) => void;
};

/** Opens the edit dialog for one transaction. */
function EditButton({ transaction, onEdit }: EditButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Edit ${transaction.description}`}
      onClick={() => onEdit(transaction.id)}
      className="rounded-lg border border-card-border bg-card px-3 py-1 text-sm font-medium text-foreground transition-colors hover:border-foreground/30"
    >
      Edit
    </button>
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
