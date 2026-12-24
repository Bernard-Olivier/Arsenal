import { useId, useLayoutEffect, useRef, useState } from "react";
import { getCategoryName } from "@/src/app/bank-statement-customizer/_lib/categories";
import {
  applyEdit,
  getTransactionValues,
  isEdited,
} from "@/src/app/bank-statement-customizer/_lib/editTransaction";
import { getEditErrorMessage } from "@/src/app/bank-statement-customizer/_lib/errorMessages";
import { formatTransactionDate } from "@/src/app/bank-statement-customizer/_lib/format";
import type {
  EditError,
  EditErrors,
  Transaction,
  TransactionValues,
} from "@/src/app/bank-statement-customizer/_lib/types";

/** Props for `EditTransactionDialog`. */
type EditTransactionDialogProps = {
  /** Transaction to edit. */
  transaction: Transaction;
  /** The same transaction as it was uploaded. */
  uploaded: Transaction;
  /** Every category with transactions or a budget. */
  categories: string[];
  /** Called with the edited transaction once its values are valid. */
  onSave: (transaction: Transaction) => void;
  /** Called to give the transaction its uploaded values again. */
  onReset: () => void;
  /** Called to delete the transaction. */
  onDelete: () => void;
  /** Called when the dialog is closed without saving. */
  onClose: () => void;
};

/** Class names shared by the text boxes and the dropdown. */
const INPUT_CLASS =
  "w-full rounded-lg border border-card-border bg-card px-3 py-2 text-base outline-none focus:border-foreground/40";

/** Class names shared by the buttons. */
const BUTTON_CLASS =
  "rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30";

/** Dropdown value for a new category. Existing ones start with `EXISTING`, so they can't match it. */
const NEW_CATEGORY = "new";

/** Start of the dropdown value of an existing category. */
const EXISTING = "existing:";

/** Form to edit one transaction. Open for as long as it is rendered. */
export function EditTransactionDialog({
  transaction,
  uploaded,
  categories,
  onSave,
  onReset,
  onDelete,
  onClose,
}: EditTransactionDialogProps) {
  /** The dialog element, opened and closed through its own methods. */
  const dialogRef = useRef<HTMLDialogElement>(null);
  /** Id of the heading that names the dialog. */
  const headingId = useId();
  /** Id of the category dropdown. */
  const categoryId = useId();
  /** Text in the form. */
  const [values, setValues] = useState(() => getTransactionValues(transaction));
  /** Errors from the last attempt to save. */
  const [errors, setErrors] = useState<EditErrors>({});

  /** Opens the dialog. Closing it before it is removed returns focus to the Edit button. */
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  /** Changes one value in the form. */
  function setValue(field: keyof TransactionValues, value: string | null) {
    setValues(current => ({ ...current, [field]: value }));
  }

  /** Picks an existing category, or starts a new one. */
  function handleCategoryChange(value: string) {
    if (value === NEW_CATEGORY) {
      setValue("newCategory", "");
    } else {
      setValue("newCategory", null);
      setValue("category", value.slice(EXISTING.length));
    }
  }

  /** Saves the values, or shows what is wrong with them. */
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = applyEdit(transaction, uploaded, values, categories);
    if (result.ok) onSave(result.transaction);
    else setErrors(result.errors);
  }

  /** Passes on that the dialog closed. Strict Mode also closes it, but opens it again. */
  function handleClose() {
    if (!dialogRef.current?.open) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onClose={handleClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-card-border bg-background p-4 text-foreground backdrop:bg-black/50"
    >
      <h2 id={headingId} className="text-lg font-medium">
        Edit transaction
      </h2>
      <p className="mt-1 text-sm text-foreground/70">
        {formatTransactionDate(transaction.transactionDate)}
      </p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
        <TextField
          label="Description"
          value={values.description}
          error={errors.description}
          onChange={value => setValue("description", value)}
        />
        <div className="flex flex-col gap-1 text-sm">
          <label htmlFor={categoryId} className="text-foreground/70">
            Category
          </label>
          <select
            id={categoryId}
            value={values.newCategory === null ? EXISTING + values.category : NEW_CATEGORY}
            onChange={event => handleCategoryChange(event.target.value)}
            className={INPUT_CLASS}
          >
            {["", ...categories.filter(category => category !== "")].map(category => (
              <option key={category} value={EXISTING + category}>
                {getCategoryName(category)}
              </option>
            ))}
            <option value={NEW_CATEGORY}>New category</option>
          </select>
        </div>
        {values.newCategory !== null && (
          <TextField
            label="New category name"
            value={values.newCategory}
            error={errors.newCategory}
            onChange={value => setValue("newCategory", value)}
          />
        )}
        <TextField
          label="Money in"
          value={values.moneyIn}
          error={errors.moneyIn}
          onChange={value => setValue("moneyIn", value)}
        />
        <TextField
          label="Money out"
          note="Starts with a minus sign, like -1234.56."
          value={values.moneyOut}
          error={errors.moneyOut}
          onChange={value => setValue("moneyOut", value)}
        />
        <TextField
          label="Fee"
          note="Already included in money out, so changing only the fee doesn't change net."
          value={values.fee}
          error={errors.fee}
          onChange={value => setValue("fee", value)}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="submit" className={BUTTON_CLASS}>
            Save
          </button>
          <button type="button" onClick={onClose} className={BUTTON_CLASS}>
            Cancel
          </button>
          {isEdited(transaction, uploaded) && (
            <button type="button" onClick={onReset} className={BUTTON_CLASS}>
              Reset to original
            </button>
          )}
          <button type="button" onClick={onDelete} className={BUTTON_CLASS}>
            Delete
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** Props for `TextField`. */
type TextFieldProps = {
  /** Name of the field. */
  label: string;
  /** Extra explanation below the field. */
  note?: string;
  /** Current text. */
  value: string;
  /** What is wrong with the text, if anything. */
  error?: EditError;
  /** Called with the new text on every keystroke. */
  onChange: (value: string) => void;
};

/**
 * One labelled text box with its error. Amounts use it too, because a phone's
 * number keyboard may have no minus sign.
 */
function TextField({ label, note, value, error, onChange }: TextFieldProps) {
  /** Id of the text box, and the start of the ids that describe it. */
  const id = useId();

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="text-foreground/70">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        onChange={event => onChange(event.target.value)}
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-note ${id}-error`}
        className={INPUT_CLASS}
      />
      {note && (
        <p id={`${id}-note`} className="text-xs text-foreground/70">
          {note}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-red-600 dark:text-red-400">
          {getEditErrorMessage(error)}
        </p>
      )}
    </div>
  );
}
