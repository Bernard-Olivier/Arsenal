# bs-15 - Edit Transactions
**Base commit**: 90fe981262a640561b0247b3de9edc1b91699d26

## Plan
Build bs-10 first; this plan extends the files it adds. Each `Transaction` gets an `id`, its position in the sorted upload. The store keeps `uploadedTransactions` unchanged beside the current `transactions`. The uploaded copy gives the statement's date range, the "Edited" label and Reset. Editing, resetting and deleting replace `transactions`, and totals, category totals and periods are already worked out from it on each render. Validation and edits live in a new pure module, `editTransaction.ts`, and one shared dialog serves both the table and the phone cards.

## API Design
* **`src/app/bank-statement-customizer/_lib/types.ts`**
  * `Transaction` gains `id`: its position in the uploaded statement, newest first, counted from 0.
  * New type `StatementRange`: `start` and `end` dates, both inclusive.
  * New type `TransactionValues`: the form's text for `description`, `category`, `moneyIn`, `moneyOut` and `fee`.
  * New types `EditError` (`blank-description`, `invalid-amount`, `must-not-be-negative`, `must-not-be-positive`), `EditErrors` (at most one `EditError` per field) and `EditResult` (the edited transaction, or its `EditErrors`).
* **`src/app/bank-statement-customizer/_lib/periods.ts`**
  * `getStatementRange(transactions)` returns the `StatementRange` of the uploaded transactions.
  * `getSalaryPeriods(transactions, range)` and `getDatesError(start, end, range)` use the range instead of the first and last transactions. `getSalaryPeriods` always returns at least one period.
  * `getPeriodContaining(periods, date)` returns the period that contains the date.
* **`src/app/bank-statement-customizer/_lib/editTransaction.ts`** - new module:
  * `getTransactionValues(transaction)` returns the text to fill the form with. Amounts are plain, e.g. `-1234.56`.
  * `applyEdit(transaction, values, categories)` returns an `EditResult`.
  * `isEdited(transaction, uploaded)` compares the editable fields (sub-task 3).
  * `restoreTransaction(transactions, transaction)` puts it back in `id` order (sub-task 4).
* **`src/app/bank-statement-customizer/_lib/categories.ts`** - `getCategories(transactions)` returns each distinct category, by name.
* **`src/app/bank-statement-customizer/_lib/parseStatement.ts`** - sets `id` after sorting, and exports `parseCents`.
* **`src/app/bank-statement-customizer/_lib/errorMessages.ts`** - `getEditErrorMessage(error)`.
* **`src/app/bank-statement-customizer/store.ts`** - adds `uploadedTransactions`, `editingId` and `deletedTransaction`, with actions to open and close the dialog, save, reset, delete, undo and dismiss.
* **`src/app/bank-statement-customizer/_components/EditTransactionDialog.tsx`** - the edit form, in a native `<dialog>` opened with `showModal()`.
* **`src/app/bank-statement-customizer/_components/UndoDelete.tsx`** - message with Undo and Dismiss.

## Context
Line numbers are from before bs-10 is built.
* **`src/app/bank-statement-customizer/_lib/periods.ts`** - `getSalaryPeriods` (line 8) and `getDatesError` (line 50) read the statement's dates from the first and last transactions.
* **`src/app/bank-statement-customizer/_components/StatementView.tsx`** - line 79 falls back to the latest period when the selected one is gone, and line 80 fails when there are no periods.
* **`src/app/bank-statement-customizer/_components/PeriodPicker.tsx`** - lines 31 and 32 take the statement's dates from the first and last periods, which still cover the whole range. It needs no change.
* **`src/app/bank-statement-customizer/_lib/parseStatement.ts`** - `nr` isn't checked for duplicates, so it can't identify a transaction. `parseCents` (line 108) returns null when blank and undefined when invalid.
* **`src/app/bank-statement-customizer/_components/TransactionList.tsx`** - uses the index as key on lines 27 and 49.
* **`src/app/bank-statement-customizer/_lib/format.ts`** - `formatCents` adds non-breaking spaces, which `parseCents` rejects, so it can't fill the form.
* **`src/app/bank-statement-customizer/store.ts`** - `NO_SELECTION` (line 34) resets the selection on upload and `clear`. The new state must be reset there too.
* **bs-10** - `getCategory` turns a spaces-only category into blank text, and `getCategoryName` shows blank as "Uncategorised". `selectPeriod` and `setOwnDates` reset the filters.
* **Decisions**
  * The date can't be edited, so an edit never changes the order. The dialog shows it as text.
  * The statement's dates stay as uploaded, even when its first or last transaction is deleted. Deleting everything leaves one empty period.
  * `selectedPeriodStart` is set to the latest period's start at upload, and is null only without a statement. The view shows the period containing that date. Edits, resets, deletes and undo never change it, so undoing a change also brings back its period.
  * Amounts are signed, in the file's format. `1 234.56` and `R250` are rejected. Money in can't be negative, and money out and the fee can't be positive. Zero and blank are allowed.
  * An amount whose value the user didn't change is always accepted, because a file can hold a refunded fee.
  * A blank description is an error, unless it was already blank. Picking "Uncategorised" is allowed, but a blank new category is an error.
  * Category is a dropdown of every category in the current `transactions`, plus "Uncategorised" and "New category", which shows a text box.
  * A new category that matches an existing one apart from capitals or outer spaces uses the existing name. `Salary` and `Transfer` always match this way, even when no transaction has them. Otherwise it is saved without the outer spaces. A category the user didn't change keeps its exact text.
  * `moneyOut` already includes the fee, so changing only the fee doesn't change Net. The form says so beside the field.
  * Saving without changes closes the dialog and keeps Undo available.
  * Search and category filters stay on after a change, so a recategorised transaction can drop out of the filtered list.
  * Only the last delete can be undone. Its message stays until it is dismissed, or the next edit, reset, delete, upload or Clear. Undo restores earlier edits too.
* **Rules** - JSDoc on every function and type member. Tools must not import from each other. Use the shared design tokens. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
* **Personal information** - use only made-up data in tests and browser checks. Never log or save transactions.
* **Tests** - in `src/app.tests/bank-statement-customizer/_lib/`. `editTransaction.test.ts` is new. `periods.test.ts` is updated for the range, `parseStatement.test.ts` for the `id`, and `categories.test.ts` for `getCategories`. Any test that builds a `Transaction` needs an `id`. `format.test.ts`, `excludedCategories.test.ts` and the other suites are re-run for regression.

## 1. **Keep the shown period steady when transactions change**
  - **Status**: Done
  - **TODO**:
    - Add `StatementRange`, `getStatementRange` and `getPeriodContaining`.
    - Pass the range to `getSalaryPeriods` and `getDatesError`.
    - Add `uploadedTransactions` to the store, and set `selectedPeriodStart` at upload.
    - Show the period containing `selectedPeriodStart`.
  - **Files**: `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_lib/periods.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/periods.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover a range without transactions, a range wider than the transactions, and finding the period for a date after periods merge or split. In the browser, with made-up CSVs at 1280px and 390px wide:
    - The latest period shows after an upload.
    - Previous, Next and own dates, including their errors, behave as before.

## 2. **Edit a transaction**
  - **Status**: Done
  - **TODO**:
    - Add `id` to `Transaction`, set it in `parseStatement`, and use it as the list's key.
    - Add `getTransactionValues`, `applyEdit`, `getCategories` and `getEditErrorMessage`.
    - Add an Edit button to each row and card, with the transaction's description in its accessible label.
    - Add the dialog, with the date as text, the five fields, Save and Cancel. Show each error beside its field.
    - Add `editingId` and the open, close and save actions to the store.
  - **Files**: `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_lib/parseStatement.ts`, `src/app/bank-statement-customizer/_lib/editTransaction.ts`, `src/app/bank-statement-customizer/_lib/categories.ts`, `src/app/bank-statement-customizer/_lib/errorMessages.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/EditTransactionDialog.tsx`, `src/app/bank-statement-customizer/_components/TransactionList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/editTransaction.test.ts`, `src/app.tests/bank-statement-customizer/_lib/categories.test.ts`, `src/app.tests/bank-statement-customizer/_lib/parseStatement.test.ts`, `src/app.tests/bank-statement-customizer/_lib/periods.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover each field, exact cents, non-numeric amounts, wrong signs, an unchanged wrong sign, blank values, category matching, and saving without changes. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Saving updates the list, totals, category totals and periods immediately.
    - Invalid values show errors, and nothing is saved.
    - Cancel and Escape change nothing, and focus returns to the Edit button.
    - A transaction can move to an existing category, a new one and "Uncategorised".
    - Moving a bonus out of `Salary` while viewing its period shows the merged period.

## 3. **Mark and reset edited transactions**
  - **Status**: Done
  - **TODO**:
    - Add `isEdited`, and an "Edited" label in the table and cards.
    - Add "Reset to original" to the dialog, only for edited transactions. It applies immediately and closes the dialog.
  - **Files**: `src/app/bank-statement-customizer/_lib/editTransaction.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/EditTransactionDialog.tsx`, `src/app/bank-statement-customizer/_components/TransactionList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/editTransaction.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover a transaction that is unedited, edited in each field, and edited back to its original values. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Only edited transactions show the label and the Reset button.
    - Reset brings back the original values, totals, category totals and periods, and removes the label.
    - Editing a transaction back to its original values also removes the label.

## 4. **Delete with undo**
  - **Status**: Done
  - **TODO**:
    - Add `restoreTransaction`.
    - Add `deletedTransaction` to the store, with the delete, undo and dismiss actions. Clear it on the next edit or reset, and on upload and `clear`.
    - Add Delete to the dialog. It applies immediately and closes the dialog.
    - Add `UndoDelete`, fixed to the bottom of the screen and announced to screen readers. Move focus to Undo after a delete.
  - **Files**: `src/app/bank-statement-customizer/_lib/editTransaction.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/EditTransactionDialog.tsx`, `src/app/bank-statement-customizer/_components/UndoDelete.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/editTransaction.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover restoring at the start, middle and end of the list, and into an empty list. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Delete and Undo update the list, totals, category totals and periods immediately.
    - Undo restores the transaction's position and earlier edits.
    - Dismiss, the next edit or reset, upload and Clear each remove the message. Another delete replaces it.
    - Deleting every transaction shows "No transactions in these dates." without errors, and the statement's dates don't change.
    - After a refresh, uploading the same file shows the original data.

## Review
Sub-agent review: three low-severity findings.
* **Fixed** - an unusual uploaded value, such as a refunded fee or a spaces-only category, couldn't be entered again after it was changed. `applyEdit` now also takes the uploaded transaction and always accepts its values.
* **Fixed after the human review** - typing `salary` or `transfer` when no transaction has that category saved it as typed, so it didn't start a period or wasn't excluded.
* **Fixed after the human review** - "New category" left blank saved as "Uncategorised". It is now an error.

Not in the plan: `parseCents` also rejects amounts too large to hold exactly, in uploads too.
