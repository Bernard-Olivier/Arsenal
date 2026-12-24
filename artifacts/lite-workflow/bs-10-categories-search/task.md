# bs-10 - Categories Search
* **Status**: Not started
* **Description**: See where the money went per category, and find transactions.
* **Dependencies**: bs-05

## Requirements
1. Shows a total and transaction count per `Category` for the selected period, largest spend first.
2. Category names use the text exactly as it is in the CSV. Blank ones show as "Uncategorised".
3. Selecting a category filters the transaction list to it.
4. The user can search the transaction list by description.
5. Search and category filters affect only the list, not the period totals.
6. The user can exclude a category from all totals, and include it again.
7. Excluded categories are remembered in the browser. `Transfer` starts excluded.

## Out of Scope
* Category rules or automatic categorising.
* Grouping by `Parent Category`.
* Charts.

## Context
Capitec already gives each transaction a category, so the tool uses that text as is. Transfers, such as interest sweeps and round-ups to savings, would look like spending, so they are left out of the totals unless the user includes them.

## Notes
1. Excluding a category also changes the money in, money out, fees and net totals from bs-05.
2. Only the names of excluded categories are saved in the browser, never transactions.
