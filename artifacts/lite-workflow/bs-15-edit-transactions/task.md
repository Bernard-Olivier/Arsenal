# bs-15 - Edit Transactions
* **Status**: Not started
* **Description**: Correct or remove transactions from the uploaded statement.
* **Dependencies**: bs-10

## Requirements
1. The user can edit a transaction's description, category, money in, money out and fee.
2. For category, the user can pick one already in the statement or type a new one.
3. Invalid values, such as a blank description or a non-numeric amount, show an error and aren't saved.
4. The user can delete a transaction, with an undo straight afterwards.
5. Edited transactions are marked, and each can be reset to its original values.
6. Totals, category totals and salary periods update immediately after an edit, delete, undo or reset.
7. Edits and deletions change only the data in memory, never the CSV file. They are lost on refresh.

## Out of Scope
* Editing a transaction's date.
* Adding new transactions.
* Bulk editing.
* Exporting the edited statement.
* Keeping edits after a refresh.

## Context
Some transactions have the wrong category or shouldn't count. Statement data is held only in memory, so edits are too, and the user redoes them after uploading the file again.

## Notes
1. Changing a transaction to or from `Salary` can add or remove a period. For example, moving a bonus out of `Salary` removes the extra period it created.
