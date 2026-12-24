import { useId, useState } from "react";

/** Props for `ClearSavedData`. */
type ClearSavedDataProps = {
  /** Called once the user confirms. */
  onClear: () => void;
};

/** Class names shared by the buttons. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card px-3 py-1 font-medium transition-colors hover:border-foreground/30";

/** Clears what the tool saved in the browser, after a confirmation. */
export function ClearSavedData({ onClear }: ClearSavedDataProps) {
  /**
   * How far the user is. `cancelled` and `cleared` return focus to the first button.
   * `cleared` ends when the user moves on, so its message can't become outdated.
   */
  const [step, setStep] = useState<"ready" | "confirming" | "cancelled" | "cleared">("ready");

  /** Id of the question. */
  const questionId = useId();

  /** Clears the saved data and says so. */
  function handleClear() {
    onClear();
    setStep("cleared");
  }

  return (
    <section
      aria-label="Saved data"
      className="mt-12 border-t border-card-border pt-4 text-sm text-foreground/70"
    >
      <p>
        Your excluded categories and budgets are saved in this browser. Transactions are never saved.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-foreground">
        {step === "confirming" ? (
          <>
            <p id={questionId}>Clear all excluded categories and budgets?</p>
            <button
              type="button"
              onClick={handleClear}
              aria-describedby={questionId}
              className={BUTTON_CLASS}
            >
              Clear
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setStep("cancelled")}
              aria-describedby={questionId}
              className={BUTTON_CLASS}
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            autoFocus={step !== "ready"}
            onClick={() => setStep("confirming")}
            onBlur={() => setStep(current => (current === "cleared" ? "ready" : current))}
            className={BUTTON_CLASS}
          >
            Clear saved data
          </button>
        )}
        <p role="status">{step === "cleared" && "Saved data cleared."}</p>
      </div>
    </section>
  );
}
