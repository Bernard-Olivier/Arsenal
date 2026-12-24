# bs-00 - Statement Upload
**Base commit**: 8b2ca8f7cfafa55e4e0e0d39d2a0467b12051fed

## Plan
Add a new tool at `/bank-statement-customizer`. The browser reads the CSV file, Papa Parse splits it, and `parseStatement` validates it into transactions held in a Zustand store. There is no Server Function, so statement data never leaves the browser. Only a fully valid file loads; anything else clears the current statement and shows an error.

## API Design
* **{`src/app/bank-statement-customizer/_lib/types.ts`}** - `Transaction`: `nr`, `transactionDate`, `description`, `category`, `moneyIn`, `moneyOut`, `fee`. Also the parse error codes and result type.
  * `transactionDate` is sortable text, `2025-07-01T01:24`, never a `Date`, to avoid timezone shifts.
  * Amounts are whole cents, `null` when blank, with the sign as it is in the file.
* **{`src/app/bank-statement-customizer/_lib/parseStatement.ts`}** - `parseStatement(text)` returns `{ ok: true, transactions }` or `{ ok: false, error }`. Errors cover a wrong header, no transactions, and a bad row with its line number. Errors never include row contents.
* **{`src/app/bank-statement-customizer/_lib/errorMessages.ts`}** - user-facing message per error, including a file that can't be read.
* **{`src/app/bank-statement-customizer/_lib/format.ts`}** - formats dates and cents for display.
* **{`src/app/bank-statement-customizer/store.ts`}** - transactions, error, and the actions to load a file's result and clear.

## Context
* **{`src/app/page.tsx`}** - the `tools` array (line 4) drives the home page cards. Add one entry.
* **{`src/app/steam-intersect/layout.tsx`}** and **{`src/app/steam-intersect/page.tsx`}** - the page shell and metadata pattern to follow.
* **{`src/app/steam-intersect/store.ts`}** - the store pattern: state and actions in one `create()` call.
* **{`src/app/steam-intersect/_components/GroupCreationView.tsx`}** - the `role="alert"` error style (line 57) and button style (line 81).
* **{`src/app/steam-intersect/_lib/errorMessages.ts`}** - the error message map pattern.
* **{`src/app/globals.css`}** - design tokens: `background`, `foreground`, `card`, `card-border`.
* **Rules** - tools must not import from each other. JSDoc on every function and type member. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
* **Personal information** - use only made-up data in tests, and never log statement contents.
* **Uncommitted changes** - `package.json` and `package-lock.json` had an unrelated `playwright` change when this was planned. Keep it out of sub-task 1's commit.
* **Tests** - new tests go in `src/app.tests/bank-statement-customizer/_lib/`. The existing suites in `src/app.tests/` are re-run for regression, not updated.

## 1. **Parse a Capitec CSV**
  - **Status**: Done
  - **TODO**:
    - Add `papaparse` and `@types/papaparse`.
    - Write `parseStatement`. Detect comma, semicolon or tab by matching the 12 Capitec column names in order.
    - Keep only Nr, Transaction Date, Description, Category, Money In, Money Out and Fee.
    - Accept amounts like `-1234.56` only. One bad row rejects the whole file.
    - Sort newest `Transaction Date` first, then highest Nr first.
    - Add `*.csv` to `.gitignore`.
  - **Files**: `src/app/bank-statement-customizer/_lib/types.ts`, `src/app/bank-statement-customizer/_lib/parseStatement.ts`, `src/app.tests/bank-statement-customizer/_lib/parseStatement.test.ts`, `package.json`, `package-lock.json`, `.gitignore`
  - **Acceptance criteria**: `npm test` and `npx tsc --noEmit` pass. Tests cover all three separators, quoted fields, a BOM, CRLF, single-digit hours, blank amounts, negative Money Out, sort order, a wrong header, no transactions, and a bad row reported by line number.

## 2. **Tool page with upload and Clear**
  - **Status**: Done
  - **TODO**:
    - Add the layout, page and store.
    - Add an "Upload CSV" button that also accepts a dropped file. One file at a time.
    - Show errors, and add the "Clear" button.
    - Clear the store when the user leaves the page. Ignore a file read that finishes after a clear, a leave or a newer upload.
    - Show the transaction count until sub-task 3 adds the list.
    - Add the home page card.
  - **Files**: `src/app/bank-statement-customizer/layout.tsx`, `src/app/bank-statement-customizer/page.tsx`, `src/app/bank-statement-customizer/store.ts`, `src/app/bank-statement-customizer/_lib/errorMessages.ts`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app/bank-statement-customizer/_components/StatementUpload.tsx`, `src/app/page.tsx`
  - **Acceptance criteria**: `npm run lint` and `npm run build` pass. In the browser:
    - The home page card opens the tool.
    - A valid file loads by button and by drop, and a second file replaces it.
    - An invalid file clears the statement and shows an error.
    - Clear, refresh and leaving the page each remove the data, even if a file is still being read.
    - No network request contains statement data.

## 3. **Transaction list**
  - **Status**: Done
  - **TODO**: Replace the count with the transaction list: a six-column table on desktop, cards on a phone. Format dates and amounts for display, leaving blank amounts blank.
  - **Files**: `src/app/bank-statement-customizer/_components/TransactionList.tsx`, `src/app/bank-statement-customizer/_components/StatementView.tsx`, `src/app/bank-statement-customizer/_lib/format.ts`, `src/app.tests/bank-statement-customizer/_lib/format.test.ts`
  - **Acceptance criteria**: `npm test`, `npm run lint` and `npm run build` pass. Date, description, category, money in, money out and fee all show, newest first, with no sideways page scrolling at 375px or 1280px wide.

## Review
Fixed: added the tool to the list in `README.md`.

Rejected:
* **`description` and `category` aren't trimmed** - bs-10 needs the category text exactly as it is in the CSV, and padding in a real export isn't confirmed.
* **A file that isn't UTF-8 shows wrong characters** - no evidence that Capitec exports use another encoding. Check it against an export.
* **A file dropped outside the upload area isn't handled** - the plan only asks for drops on the upload area.
* **`.claude/CLAUDE.md` still says the site hosts one tool** - not in the plan. Left for the user to decide.

Checked: the user uploaded a real export and it loaded (`task.md` note 4).
