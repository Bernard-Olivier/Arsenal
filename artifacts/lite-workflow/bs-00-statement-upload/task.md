# bs-00 - Statement Upload
* **Status**: Done
* **Description**: Upload a Capitec CSV statement and see its transactions.
* **Dependencies**: None

## Requirements
1. The home page has a card that opens the new tool.
2. The user can upload one Capitec CSV file. Uploading another replaces it.
3. Transactions are listed newest `Transaction Date` first, showing date, description, category, money in, money out and fee.
4. A file that isn't a valid Capitec export shows a clear error.
5. Statement data never leaves the browser and is gone on refresh.
6. A "Clear" button removes the statement data without a refresh.
7. Works on phone and desktop.

## Out of Scope
* Banks other than Capitec.
* Multiple files or combining statements.
* Saving transactions, or syncing between devices.

## Context
The banking app only shows ranges that start on the 1st of the month, but salary is paid around the 26th. This tool lets the user upload an exported statement and view it by pay period instead. This task delivers the upload and the transaction list that the other tasks build on.

## Notes
1. Capitec columns, in order: Nr, Account, Posting Date, Transaction Date, Description, Original Description, Parent Category, Category, Money In, Money Out, Fee, Balance.
2. `Posting Date` is a date only (`2025-07-01`). `Transaction Date` includes a time, and the hour may be a single digit (`2025-07-01 1:24`).
3. `Money Out` values are negative. Money In, Money Out and Fee can be blank.
4. The sample was pasted with wide spacing, so the file's actual separator is not confirmed. Check it against an export.
5. Statements contain personal information (account number, part of card numbers, names of other people). Use only made-up data in tests and examples, and never log statement contents.
6. Decided in planning: leaving the tool's page also clears the statement data, not only a refresh or "Clear".
7. Decided in planning: Account, Posting Date, Original Description, Parent Category and Balance are dropped after parsing. The `Balance` check in bs-05 is done by hand against an export.
