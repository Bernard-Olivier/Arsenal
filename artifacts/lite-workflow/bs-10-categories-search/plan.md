# bs-10 - Categories Search
**Base commit**: 90fe981262a640561b0247b3de9edc1b91699d26

## Plan
Work out category totals, filtering and exclusions in a new pure module, `categories.ts`. The store holds only what the user chose: the selected category, the search text and the excluded categories. Everything else is worked out from `transactions` on each render, never stored, so edits in bs-15 will update it. The excluded category names are saved in the browser by their own small module. `StatementView` shows the period controls, the totals, the categories, the filters, then the list.

## API Design
* **`src/app/bank-statement-customizer/_lib/types.ts`** - new type `CategoryTotal`: `category` (blank text when uncategorised), `net` in cents, signed as in the file, and `count`.
* **`src/app/bank-statement-customizer/_lib/categories.ts`** - new module:
  * `getCategory(transaction)` returns the exact text, or blank text when it holds only spaces. Used wherever categories are compared.
  * `getCategoryName(category)` returns the text to show, "Uncategorised" when blank.
  * `getCategoryTotals(transactions)` returns `CategoryTotal[]`, lowest net first, then by name.
  * `filterTransactions(transactions, category, search)` keeps the order of the list. A null category means all (sub-task 2).
  * `getIncludedTransactions(transactions, excludedCategories)` leaves out excluded categories (sub-task 3).
* **`src/app/bank-statement-customizer/_lib/excludedCategories.ts`** - new module, the only code that uses browser storage. `loadExcludedCategories()` returns the saved names, or `["Transfer"]` when there are none or they can't be read. `saveExcludedCategories(categories)` does nothing when the write fails.
* **`src/app/bank-statement-customizer/store.ts`** - adds the selected category (null for all) and search text in sub-task 2, and the excluded categories in sub-task 3, with their actions.
* **`src/app/bank-statement-customizer/_components/CategoryList.tsx`** - collapsible category totals, with selecting and excluding.
* **`src/app/bank-statement-customizer/_components/TransactionFilters.tsx`** - search box and active category.

## Context
* **`src/app/bank-statement-customizer/_components/StatementView.tsx`** - `StatementPeriod` (line 73) works out `periodTransactions` on line 82. Line 99 passes them to `PeriodTotals` and line 101 to `TransactionList`. Exclusions apply only to the first, filters only to the second. `CategoryList` always gets all of them.
* **`src/app/bank-statement-customizer/_components/PeriodTotals.tsx`** - adds up whatever it is given, so it needs no change.
* **`src/app/bank-statement-customizer/_components/TransactionList.tsx`** - shows the category on line 32 for the table and line 53 for the phone cards, where a blank one is left out.
* **`src/app/bank-statement-customizer/_lib/periods.ts`** - `getSalaryPeriods` must keep getting every transaction, so excluding `Salary` doesn't change the periods. `getTotals` shows how blank amounts are added.
* **`src/app/bank-statement-customizer/_lib/parseStatement.ts`** - `category` isn't trimmed.
* **`src/app/bank-statement-customizer/store.ts`** - `NO_SELECTION` (line 34) resets the period on upload and `clear`. `selectPeriod` (line 71) and `setOwnDates` (line 73) must also reset the filters. `clear` also runs on leaving the page, so it must not reset or save the excluded categories.
* **Decisions**
  * A category's total is money in + money out, so a refund reduces it. Income comes last.
  * An excluded category stays in its sorted position and still shows its own amount and count. Only the included rows add up to Net.
  * Transactions in an excluded category stay in the list and can be searched, but are dimmed.
  * One category can be selected at a time.
  * Changing the period or either date resets both filters.
  * Names are grouped by their exact text. A blank category is kept and saved as blank text, so it can't be confused with a category really named "Uncategorised".
  * Excluded categories load when the store is created. The server has no browser storage and uses the default. This can't cause a hydration mismatch, because categories show only after an upload.
  * An empty saved list is valid and means nothing is excluded, including `Transfer`.
  * When storage is blocked, exclusions work until refresh, with no message.
  * With two tabs open, the last change saved wins.
* **bs-20** - will save budgets and clear everything saved, including the excluded categories. Nothing for it is built here.
* **Rules** - JSDoc on every function and type member. Tools must not import from each other. Use the shared design tokens. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
* **Personal information** - use only made-up data in tests and browser checks. Never log or save transactions.
* **Tests** - `categories.test.ts` and `excludedCategories.test.ts` are new, in `src/app.tests/bank-statement-customizer/_lib/`. `periods.test.ts`, `format.test.ts`, `parseStatement.test.ts` and the other suites are re-run for regression.

## 1. **Show category totals**
  - **Status**: Done
  - **TODO**:
    - Add the `CategoryTotal` type, `getCategory`, `getCategoryName` and `getCategoryTotals`.
    - Add a collapsible "Categories" section, open at first, between the totals and the list, with each category's net amount and transaction count.
    - Show blank categories as "Uncategorised" there and in the transaction list.
    - Rename the top heading to "Statement" and put a "Transactions" heading above the list.
  - **Files**: `src/app/bank-statement-customizer/_lib/categories.ts`, `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app/bank-statement-customizer/_components/TransactionList.tsx`, `src/app.tests/bank-statement-customizer/_lib/categories.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover refunds, blank amounts, sort order, ties, counts, blank and spaces-only categories, and names kept exactly as in the file. In the browser, with made-up CSVs at 1280px and 390px wide:
    - The category amounts add up to Net and change with the period.
    - Blank categories show as "Uncategorised" in both places.
    - The section collapses and opens, and long names wrap without breaking the layout.

## 2. **Filter by category and search**
  - **Status**: Done
  - **TODO**:
    - Add `filterTransactions`. Search matches any part of the description, ignoring case and spaces around the search text.
    - Add the selected category and search text to the store. Reset both on upload, clear, and a change of period or own dates.
    - Make each category name a button that filters the list, and removes the filter when clicked again.
    - Add a search box above the list, with the active category beside it and a way to clear it.
    - Show a message and a button to clear the filters when nothing matches. Keep "No transactions in these dates." for dates without any.
  - **Files**: `src/app/bank-statement-customizer/_lib/categories.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/TransactionFilters.tsx`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/categories.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover each filter, both together, the blank category, ignoring case and spaces, and no matches. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Filtering changes the list, but neither the period totals nor the category totals.
    - Previous, Next, changing either date, upload and Clear each reset both filters.
    - The no-matches message shows, and its button brings back the full list.

## 3. **Exclude categories from totals**
  - **Status**: Done
  - **TODO**:
    - Add `excludedCategories.ts` and `getIncludedTransactions`.
    - Add the excluded categories to the store, saved only when the user excludes or includes one.
    - Add an Exclude / Include button per category, with the category's name in its accessible label.
    - Leave excluded categories out of money in, money out, fees and net.
    - Dim excluded categories in the category list and their transactions in the transaction list, with screen reader text saying they aren't in the totals.
  - **Files**: `src/app/bank-statement-customizer/_lib/excludedCategories.ts`, `src/app/bank-statement-customizer/_lib/categories.ts`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_components/CategoryList.tsx`, `src/app/bank-statement-customizer/_components/TransactionList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/excludedCategories.test.ts`, `src/app.tests/bank-statement-customizer/_lib/categories.test.ts`
  - **Acceptance criteria**: `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Tests cover first use, saving and loading, an empty saved list, unreadable or wrongly shaped data, blocked storage, and excluding the blank category. In the browser, with made-up CSVs at 1280px and 390px wide:
    - `Transfer` starts excluded, and all four totals update when a category is excluded or included.
    - Exclusions, including `Transfer` being included, survive a refresh, a new upload and Clear.
    - Browser storage holds only category names.
    - Excluding `Salary` doesn't change the periods.
    - Excluded categories stay in position, and their transactions can still be filtered and searched.

## Review
Sub-agent review: three low-severity findings.
* **Fixed** - search missed descriptions with repeated spaces, which the page shows as one.
* **Fixed** - dimming was applied on top of already muted text, so it was too faint and differed between the table and cards.
* **Rejected** - a collapsed Categories section opens again after invalid or empty dates. The plan only asks for it to be open at first, and it is one click to collapse.
