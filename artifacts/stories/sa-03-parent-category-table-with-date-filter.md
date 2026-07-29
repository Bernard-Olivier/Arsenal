# Story: Parent Category Table with Date Range Filter

- Status: not started
- Dependency: sa-02-csv-upload-storage

## Description
Once a user has data loaded, they see a table with one row per Parent Category, showing aggregated totals for the active date range. Money In and Money Out are treated as separate namespaces — each Parent Category has its own Money In total and Money Out total, shown separately (e.g. via a toggle or side-by-side columns), not netted together.

Above the table sits a date range filter (from/to), defaulting to a specific window and adjustable by the user, plus a Previous Month button that steps the range backward by one salary cycle.

## Acceptance Criteria
- The table displays one row per distinct Parent Category present in the user's data, within the active date range.
- Each row shows the aggregated total for that Parent Category, separately for Money In and Money Out (e.g. toggle between the two, or both shown distinctly) — ignored transactions (from sa-05) are excluded from these totals.
- A date range filter (from/to) is shown above the table and can be changed by the user.
- The default from-date is the date of the latest transaction whose Category is "Salary"; the default to-date is the date of the last transaction overall.
- A "Previous Month" button moves the range backward one salary cycle: the new to-date becomes the day before the current range's start, and the new from-date becomes the Salary transaction date immediately preceding that.
- Changing the date range (manually or via Previous Month) recalculates all Parent Category totals in the table.
- If no Salary-category transaction exists in the data, the default from-date falls back to the earliest transaction date overall.

## Notes
- This table is the top level of the drill-down hierarchy (Parent Category → Category → Transactions), continued in sa-04 and sa-05.
- No bar chart is included in this story — table only, per current scope.

## Open Questions
- None.
