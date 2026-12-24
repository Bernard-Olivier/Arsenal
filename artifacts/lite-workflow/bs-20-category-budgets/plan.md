# bs-20 - Category Budgets
**Base commit**: 90fe981262a640561b0247b3de9edc1b91699d26

## Plan
Build bs-10 first; this plan extends the files it adds. The store holds the budgets as a list of category name and amount in cents. Spent and remaining are worked out on each render, never stored, so a change of period or an edit from bs-15 updates them. Budgets show in bs-10's category list, which now lists every category in the statement. bs-10's `excludedCategories.ts` becomes `savedData.ts`, the only code that uses browser storage, so one function can clear everything saved.

## API Design
* **`src/app/bank-statement-customizer/_lib/types.ts`**
  * New type `Budget`: `category` (exact text, blank when uncategorised) and `amount` in cents, zero or more.
  * New type `BudgetError`: `blank-amount`, `invalid-amount` or `negative-amount`.
  * New type `BudgetComparison`: `spent` and `remaining` in cents. `remaining` is negative when over budget (sub-task 3).
* **`src/app/bank-statement-customizer/_lib/categories.ts`** - `getCategoryTotals(transactions, categories)` also lists each of `categories`, with a zero net and count when it has no transactions.
* **`src/app/bank-statement-customizer/_lib/savedData.ts`** - `excludedCategories.ts` renamed. Keeps `loadExcludedCategories` and `saveExcludedCategories`, and adds:
  * `loadBudgets()` returns the saved budgets, or an empty list when there are none or they can't be read.
  * `saveBudgets(budgets)` does nothing when the write fails.
  * `clearSavedData()` removes everything the tool has saved (sub-task 4).
* **`src/app/bank-statement-customizer/_lib/budgets.ts`** - new module:
  * `parseBudgetAmount(text)` returns the amount in cents, or a `BudgetError`.
  * `compareWithBudget(net, amount)` returns a `BudgetComparison` (sub-task 3).
* **`src/app/bank-statement-customizer/_lib/errorMessages.ts`** - `getBudgetErrorMessage(error)`.
* **`src/app/bank-statement-customizer/store.ts`** - adds the budgets, with actions to set and remove one, and to clear all saved data.
* **`src/app/bank-statement-customizer/_components/BudgetEditor.tsx`** - the amount box with Save, Cancel and Remove, shown inside a category's row.
* **`src/app/bank-statement-customizer/_components/ClearSavedData.tsx`** - the "Clear saved data" button, its confirmation and its message.

## Context
Line numbers are from before bs-10 is built.
* **bs-10's plan** - `categories.ts`, `excludedCategories.ts` and `CategoryList.tsx` come from there. `getCategoryTotals` lists only categories with transactions, lowest net first, then by name. Exclusions load when the store is created, and default to `["Transfer"]`.
* **bs-15's plan** - also exports `parseCents`. If bs-15 is built first, nothing is left to do for it here.
* **`src/app/bank-statement-customizer/_lib/parseStatement.ts`** - `parseCents` (line 108) returns null when blank and undefined when invalid. It accepts a minus sign, so `parseBudgetAmount` must reject negative amounts itself.
* **`src/app/bank-statement-customizer/store.ts`** - `clear` (line 75) also runs on leaving the page, so it must not reset or save the budgets.
* **`src/app/bank-statement-customizer/_components/StatementView.tsx`** - the existing Clear button (line 51) removes only the statement. `StatementPeriod` (line 73) has both all transactions and those of the period.
* **`vitest.config.ts`** - tests run in Node without browser storage, so they need a fake, as in bs-10's storage tests.
* **Decisions**
  * Any category in the statement can have a budget, including "Uncategorised" and income categories.
  * A saved budget always has a row, even when its category isn't in the uploaded statement.
  * The order stays as in bs-10, so rows don't move when a budget is set.
  * Spent is money out less refunds, the reverse of the category's net. It is never below zero, so refunds beyond the spending leave the full budget.
  * Exactly on budget isn't over budget. Over budget is shown in words as well as colour.
  * An excluded category stays dimmed but is still compared with its budget.
  * The budget isn't scaled to the length of the period.
  * Amounts are typed without a sign, in the file's format. `1 500` and `R1500` are rejected. Zero is allowed and means planning to spend nothing.
  * Only one budget can be edited at a time.
  * Budgets match the exact category name. When bs-15 moves transactions to a new category, the budget stays with the old name.
  * "Clear saved data" leaves the uploaded statement alone. It always looks the same, whether or not anything is saved, so it can't cause a hydration mismatch.
  * When storage is blocked, budgets work until refresh, with no message. With two tabs open, the last change saved wins.
* **Rules** - JSDoc on every function and type member. Tools must not import from each other. Use the shared design tokens. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
* **Personal information** - save only category names and budget amounts, never transactions. Use only made-up data in tests and browser checks.
* **Tests** - in `src/app.tests/bank-statement-customizer/_lib/`. `budgets.test.ts` is new. `excludedCategories.test.ts` is renamed to `savedData.test.ts` and extended. `categories.test.ts` is updated. The other suites are re-run for regression.

## 1. **List every category in the statement**
  - **Status**: Done
  - **TODO**:
    - Add the `categories` parameter to `getCategoryTotals`.
    - Pass it every category in the statement, so those without transactions in the period show 0.00 and a count of 0.
  - **Files**: `src/app/bank-statement-customizer/_lib/categories.ts`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/categories.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover categories without transactions, the blank category, no duplicates and the sort order. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Every category in the statement shows in every period.
    - The category amounts still add up to Net when nothing is excluded.
    - Selecting a category without transactions shows the no-matches message.

## 2. **Set, change and remove budgets**
  - **Status**: Done
  - **TODO**:
    - Rename `excludedCategories.ts` and its test to `savedData`, and add `loadBudgets` and `saveBudgets`.
    - Add the `Budget` and `BudgetError` types, `parseBudgetAmount` and `getBudgetErrorMessage`. Export `parseCents`.
    - Add the budgets to the store, loaded when it is created and saved only when the user sets or removes one.
    - Add a "Set budget" or "Edit budget" button to each row, with the category's name in its accessible label. It opens `BudgetEditor` in the row, with Remove only when a budget exists.
    - Show each budget in its row, and list the categories of saved budgets that aren't in the statement.
  - **Files**: `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_lib/savedData.ts`, `src/app/bank-statement-customizer/_lib/budgets.ts`, `src/app/bank-statement-customizer/_lib/parseStatement.ts`, `src/app/bank-statement-customizer/_lib/errorMessages.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app/bank-statement-customizer/_components/BudgetEditor.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/savedData.test.ts`, `src/app.tests/bank-statement-customizer/_lib/budgets.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover valid, zero, blank, negative and non-numeric amounts, saving and loading, unreadable or wrongly shaped data, and blocked storage. In the browser, with made-up CSVs at 1280px and 390px wide:
    - A budget can be set, changed and removed, and Cancel changes nothing.
    - Invalid amounts show an error and aren't saved.
    - Budgets survive a refresh, a new upload and Clear.
    - A budget for a category that isn't in the new statement still shows.
    - Exclusions still work and are still remembered.
    - Browser storage holds only category names and budget amounts.

## 3. **Compare spending with budgets**
  - **Status**: Done
  - **TODO**:
    - Add `BudgetComparison` and `compareWithBudget`.
    - Show spent and remaining in each budgeted row, or "Over by" and the amount when over budget.
  - **Files**: `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_lib/budgets.ts`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app.tests/bank-statement-customizer/_lib/budgets.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover under, exactly on and over budget, a zero budget, refunds below and above the spending, and no spending. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Spent and remaining follow the selected period and own dates.
    - A budgeted category without spending shows its full budget remaining.
    - Excluding a category dims its row but doesn't change its comparison.
    - Rows stay readable on a phone, with long category names and large amounts.

## 4. **Clear everything saved in the browser**
  - **Status**: Done
  - **TODO**:
    - Add `clearSavedData`, and a store action that calls it and resets the budgets and excluded categories to their defaults.
    - Add `ClearSavedData` at the bottom of the page, always visible, with a line saying what is saved. The button is replaced by a question with Clear and Cancel, then a message, announced to screen readers, that the data was cleared.
  - **Files**: `src/app/bank-statement-customizer/_lib/savedData.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/ClearSavedData.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/savedData.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover clearing the budgets and the excluded categories, leaving other saved data on the site alone, and blocked storage. In the browser, with made-up CSVs at 1280px and 390px wide:
    - It works with and without a statement loaded, and Cancel changes nothing.
    - With a statement loaded, the budgets disappear, `Transfer` is excluded again, the totals update, and the statement stays.
    - Nothing the tool saved is left in browser storage, and nothing returns after a refresh.

## Review
Sub-agent review: four low-severity findings.
* **Fixed** - the edit dialog from bs-15 didn't offer or match a category that only has a budget. `getCategories` now also takes the budgets.
* **Fixed** - "Saved data cleared." stayed after the user saved something new. It now goes away when the user moves on.
* **Rejected** - removing a budget whose category isn't in the statement removes its row, so its button can't get focus back. There is no row left to return to.
* **Rejected** - a budget editor that is open during "Clear saved data" keeps its text. It is unsaved text the user can see, and nothing is stored without Save.

Not in the plan: `formatPlainCents` moved from `editTransaction.ts` to `format.ts`, because the budget box also uses it.
