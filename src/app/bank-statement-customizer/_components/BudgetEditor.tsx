import { useId, useState } from "react";
import { parseBudgetAmount } from "@/src/app/bank-statement-customizer/_lib/budgets";
import { getBudgetErrorMessage } from "@/src/app/bank-statement-customizer/_lib/errorMessages";
import { formatPlainCents } from "@/src/app/bank-statement-customizer/_lib/format";
import type { BudgetError } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `BudgetEditor`. */
type BudgetEditorProps = {
  /** Name of the category, as shown. */
  name: string;
  /** Current budget in cents, or null when there is none. */
  amount: number | null;
  /** Called with the new budget in cents. */
  onSave: (amount: number) => void;
  /** Called to remove the budget. */
  onRemove: () => void;
  /** Called to close without saving. */
  onCancel: () => void;
};

/** Class names shared by the buttons. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card px-3 py-1 font-medium transition-colors hover:border-foreground/30";

/** Form to set, change or remove the budget of one category. */
export function BudgetEditor({ name, amount, onSave, onRemove, onCancel }: BudgetEditorProps) {
  /** Text in the amount box. */
  const [text, setText] = useState(formatPlainCents(amount));
  /** Why the last attempt to save failed, if it did. */
  const [error, setError] = useState<BudgetError | null>(null);
  /** Id of the error message. */
  const errorId = useId();

  /** Saves the amount, or shows what is wrong with it. */
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseBudgetAmount(text);
    if (typeof result === "number") onSave(result);
    else setError(result);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder="Budget"
          aria-label={`Budget for ${name}`}
          aria-invalid={error !== null}
          aria-describedby={errorId}
          className="w-32 rounded-lg border border-card-border bg-card px-3 py-1 text-base outline-none focus:border-foreground/40"
        />
        <button type="submit" className={BUTTON_CLASS}>
          Save
        </button>
        <button type="button" onClick={onCancel} className={BUTTON_CLASS}>
          Cancel
        </button>
        {amount !== null && (
          <button type="button" onClick={onRemove} className={BUTTON_CLASS}>
            Remove
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-red-600 dark:text-red-400">
          {getBudgetErrorMessage(error)}
        </p>
      )}
    </form>
  );
}
