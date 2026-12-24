# bs-05 - Salary Periods
* **Status**: Done
* **Description**: View the statement by pay period, with totals.
* **Dependencies**: bs-00

## Requirements
1. Each `Salary` category transaction with money in starts a period on its `Transaction Date`. The period ends the day before the next salary, or at the end of the statement.
2. Several salary payments on the same day start one period.
3. Transactions before the first salary form their own period, marked as incomplete.
4. With only one period, it is shown without a period picker.
5. With no salary, the whole statement is one period and a message says why.
6. With several periods, the user can switch between them. The latest is selected first.
7. A button lets the user choose their own start date. The end date defaults to the end of the statement and can be changed. Both dates are inclusive.
8. The user can switch back from their own dates to the salary periods.
9. The transaction list covers only the selected period.
10. Money in, money out, fees and net are shown for the selected period.

## Out of Scope
* Comparing periods.
* Charts.
* Remembering the selected dates.

## Context
Salary is paid around the 26th, so a useful period runs from one salary to the next, not from the 1st of the month. The periods come from the `Salary` transactions in the uploaded statement. A statement may hold one period, several, or no salary at all.

## Notes
1. Periods use `Transaction Date`, not `Posting Date`. The two can fall in different months.
2. A bonus or second income in the `Salary` category on a different day starts its own period. The user can choose their own dates, or change its category once bs-15 is built.
3. A full pay period needs one export that covers both calendar months.
4. Not confirmed: whether `Money Out` already includes the fee. Check it against the `Balance` column so that fees aren't counted twice in net.
5. Confirmed in planning, against an export: `Money Out` already includes the fee, and no row has a fee without a `Money Out`. This settles note 4. Net is money in + money out.
