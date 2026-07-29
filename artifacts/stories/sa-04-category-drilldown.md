# Story: Category Drilldown Table

- Status: not started
- Dependency: sa-03-parent-category-table-with-date-filter

## Description
Clicking a Parent Category row in the top-level table drills down into a table listing the individual Categories that belong to that Parent Category, with the same aggregated-totals behavior, same active date range, and same Money In / Money Out direction the user was viewing at the parent level.

## Acceptance Criteria
- Clicking a Parent Category row navigates to a Category-level table scoped to that Parent Category.
- The Category table shows one row per distinct Category under the selected Parent Category, with aggregated totals for the active date range and direction (Money In or Money Out).
- Ignored transactions (from sa-05) are excluded from these totals.
- The date range filter and Previous Month button from sa-03 remain visible and functional at this level, affecting the Category table the same way.
- A way to navigate back to the Parent Category table is available (e.g. breadcrumb or back button).
- Changing the date range while viewing the Category table recalculates its totals without losing the current Parent Category selection.

## Notes
- Continues the drill-down hierarchy: Parent Category (sa-03) → Category (this story) → Transactions (sa-05).

## Open Questions
- None.
