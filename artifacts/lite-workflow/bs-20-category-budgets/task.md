# bs-20 - Category Budgets
* **Status**: Not started
* **Description**: Compare spending with a budget per category.
* **Dependencies**: bs-10

## Requirements
1. The user can set, change and remove a budget amount per category.
2. Each budgeted category shows spent, remaining and whether it is over budget for the selected period.
3. Budgeted categories with no spending still show.
4. Budgets are remembered in the browser.
5. One action clears everything the tool has saved in the browser.

## Out of Scope
* Scaling a budget to the length of the period.
* Different budgets for different periods.
* Charts and comparing periods.

## Context
The user wants to see how spending in a pay period compares with what they planned. Each budget is one amount, compared with whichever period or dates are selected, so a two-week range is still measured against the full amount.

## Notes
1. Only category names and budget amounts are saved, never transactions.
2. The clear action also removes the excluded categories saved by bs-10, which returns `Transfer` to excluded.
