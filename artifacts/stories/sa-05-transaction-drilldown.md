# Story: Transaction Drilldown Table with Ignore Toggle

- Status: not started
- Dependency: sa-04-category-drilldown

## Description
Clicking a Category row drills down into a table of the individual transactions making up that category, for the active date range and direction. Each transaction row has an ignore toggle: switching it on greys out the row visually and excludes that transaction from all category and parent-category totals (sa-03, sa-04).

Ignore state is stored server-side alongside the rest of the user's transaction data (same in-memory store and 5-hour TTL from sa-02) — it is not a separate persistence mechanism.

## Acceptance Criteria
- Clicking a Category row navigates to a transaction table scoped to that Category, date range, and direction.
- The table shows the underlying CSV fields for each transaction (Transaction Date, Description, Original Description, Category, Money In/Out, Fee, Balance as relevant).
- Each row has a toggle/checkbox to mark it as "ignored."
- Toggling ignore greys out that row visually.
- An ignored transaction is excluded from the totals shown at the Category level (sa-04) and Parent Category level (sa-03) immediately, without requiring a page reload.
- Toggling a transaction back to not-ignored restores it to the totals.
- Ignore state is persisted server-side with the user's data (subject to the same 5-hour TTL as the rest of their data) and survives navigating away from and back to this table within that window.
- A way to navigate back to the Category table is available (e.g. breadcrumb or back button).

## Notes
- Completes the drill-down hierarchy: Parent Category (sa-03) → Category (sa-04) → Transactions (this story).
- Resetting data via the Reset Data button (sa-02) clears ignore state along with everything else.

## Open Questions
- None.
