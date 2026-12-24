import { useEffect, useRef } from "react";
import type { Transaction } from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `UndoDelete`. */
type UndoDeleteProps = {
  /** Transaction that was deleted last, or null to show nothing. */
  transaction: Transaction | null;
  /** Called to put the transaction back. */
  onUndo: () => void;
  /** Called to remove the message. */
  onDismiss: () => void;
};

/** Class names shared by the buttons. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card px-4 py-1 font-medium transition-colors hover:border-foreground/30";

/**
 * Message at the bottom of the screen after a delete, with Undo. Keep it rendered
 * without a transaction, because screen readers only announce changes inside it.
 */
export function UndoDelete({ transaction, onUndo, onDismiss }: UndoDeleteProps) {
  /** Undo button, focused after each delete. */
  const undoRef = useRef<HTMLButtonElement>(null);

  /** The deleted transaction's Edit button had focus and is gone, so moves focus to Undo. */
  useEffect(() => {
    if (transaction) undoRef.current?.focus();
  }, [transaction]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center p-4">
      {transaction && (
        <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-lg border border-card-border bg-background p-3 text-sm shadow-lg">
          <p className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
            Deleted {transaction.description}
          </p>
          <button ref={undoRef} type="button" onClick={onUndo} className={BUTTON_CLASS}>
            Undo
          </button>
          <button type="button" onClick={onDismiss} className={BUTTON_CLASS}>
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
