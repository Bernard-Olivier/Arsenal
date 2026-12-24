# bs-05 - Salary Periods
**Base commit**: 79d7b096a04bafd597eee4949455afb4f72e803d

## Plan
Work out the periods, the selected transactions and their totals in a new pure module, `periods.ts`. The store holds only what the user selected. Periods are worked out from `transactions` on each render, never stored, so edits in bs-15 will update them. `StatementView` shows the period controls, then the totals, then the list.

## API Design
* **`src/app/bank-statement-customizer/_lib/types.ts`** - new types:
  * `Period`: `start` and `end` as `2025-06-26` text, both inclusive, and `kind`: `salary`, `before-salary` (incomplete) or `whole-statement` (no salary).
  * `PeriodTotals`: `moneyIn`, `moneyOut`, `fees` and `net`, in cents, signed as in the file.
* **`src/app/bank-statement-customizer/_lib/periods.ts`** - new module:
  * `getSalaryPeriods(transactions)` returns the periods, oldest first.
  * `getTransactionsBetween(transactions, start, end)` keeps the order of the list.
  * `getTotals(transactions)` returns `PeriodTotals`.
  * `getDatesError(start, end, transactions)` returns why own dates are invalid, or null (sub-task 3).
* **`src/app/bank-statement-customizer/_lib/format.ts`** - adds a date-only format, e.g. `26 Jun 2025`.
* **`src/app/bank-statement-customizer/store.ts`** - adds the selected period, identified by its start date, where null means the latest. Sub-task 3 adds the own dates, null when not in use.
* **`src/app/bank-statement-customizer/_components/PeriodPicker.tsx`** - period dates, Previous and Next, and own dates.
* **`src/app/bank-statement-customizer/_components/PeriodTotals.tsx`** - the four totals.

## Context
* **`src/app/bank-statement-customizer/store.ts`** - `loadFiles` (line 45) and `clear` (line 58) set the whole statement state. Both must also reset the selection. State and actions stay in one `create()` call.
* **`src/app/bank-statement-customizer/_components/StatementView.tsx`** - lines 36-50 pass every transaction to `TransactionList`, which needs no change. The button style is on line 43 and the `role="alert"` error style on line 31.
* **`src/app/bank-statement-customizer/_lib/types.ts`** - `transactionDate` is text like `2025-07-01T01:24`. Compare its date part as text. Use UTC for the day before a salary, so the time zone can't shift it.
* **`src/app/bank-statement-customizer/_lib/parseStatement.ts`** - transactions are sorted newest first, so the first and last give the statement's end and start. `category` isn't trimmed.
* **`src/app/bank-statement-customizer/_lib/format.ts`** - `formatCents` (line 15) is used for the totals.
* **Decisions**
  * `Money Out` already includes the fee, and no row has a fee without a `Money Out`. The user checked both against an export. Net = money in + money out, never adding fees.
  * The statement ends on its last `Transaction Date`, because `Posting Date` isn't kept.
  * Everything on a salary's date belongs to that salary's period, even if it happened earlier that day.
  * `Salary` is matched exactly, ignoring only spaces around it. Money in must be above zero.
  * Previous goes to the older period, Next to the newer one.
  * Money out, fees and net keep their minus sign, as in the list.
* **Rules** - JSDoc on every function and type member. Tools must not import from each other. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
* **Personal information** - use only made-up data in tests and browser checks, and never log statement contents.
* **Uncommitted changes** - the bs-00 code was uncommitted when this was planned. Commit it before the build starts.
* **Tests** - `src/app.tests/bank-statement-customizer/_lib/periods.test.ts` is new and `format.test.ts` is updated. `parseStatement.test.ts` and the other suites are re-run for regression.

## 1. **Work out periods and totals**
  - **Status**: Done
  - **TODO**:
    - Add the `Period` and `PeriodTotals` types.
    - Add `getSalaryPeriods`, `getTransactionsBetween` and `getTotals`.
  - **Files**: `src/app/bank-statement-customizer/_lib/periods.ts`, `src/app/bank-statement-customizer/_lib/types.ts`, `src/app.tests/bank-statement-customizer/_lib/periods.test.ts`
  - **Acceptance criteria**: `npm test` and `npx tsc --noEmit` pass. Tests cover:
    - One, several and no salaries, and several on the same day.
    - `Salary` rows without money in, which don't start a period.
    - Transactions before the first salary, and earlier on a salary's own day.
    - Periods crossing a month, a year and 29 February.
    - Both end dates being inclusive, blank amounts, and fees not counted twice.

## 2. **Show the statement by period**
  - **Status**: Done
  - **TODO**:
    - Add the selected period to the store: the latest by default, and reset on upload and clear.
    - Show the period's dates with Previous and Next, each disabled when there is nothing further. Leave the buttons out when there is only one period.
    - Mark the incomplete period, and explain when no salary was found.
    - Show the four totals, one row on desktop and two by two on a phone, with fees labelled as included in money out.
    - Pass only the selected period's transactions to the list.
  - **Files**: `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_lib/format.ts`, `src/app/bank-statement-customizer/_components/PeriodPicker.tsx`, `src/app/bank-statement-customizer/_components/PeriodTotals.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/format.test.ts`
  - **Acceptance criteria**: `npm test`, `npm run lint` and `npm run build` pass. In the browser, with made-up CSVs at 1280px and 390px wide:
    - Files with several, one and no salaries each show the right period, message, totals and list.
    - The latest period shows first, and Previous and Next stop at the ends.
    - A new upload returns to the latest period.

## 3. **Choose own dates**
  - **Status**: Done
  - **Note**: `getDatesError` returns a code, and `_lib/errorMessages.ts` turns it into text, as for `StatementError`. The `OwnDates` and `DatesError` types are in `_lib/types.ts`.
  - **TODO**:
    - Add a "Choose dates" button with start and end date inputs, limited to the statement's dates. They default to the selected period's start and the end of the statement each time they are opened.
    - Show an error in place of the totals and list when a date is blank, outside the statement, or the start is after the end.
    - Show zero totals and "No transactions in these dates." when valid dates have none.
    - Add a button back to the salary periods, or "Back to whole statement" when there is no salary.
  - **Files**: `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_lib/periods.ts`, `src/app/bank-statement-customizer/_components/PeriodPicker.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app.tests/bank-statement-customizer/_lib/periods.test.ts`
  - **Acceptance criteria**: `npm test`, `npm run lint` and `npm run build` pass, with tests for each date error. In the browser, at 1280px and 390px wide:
    - Changing either date updates the totals and list, with both dates included.
    - Each invalid case shows its error and no totals.
    - Switching back returns to the period selected before.
    - Upload and Clear both discard own dates.

## Review
The sub-agent review had no findings.
