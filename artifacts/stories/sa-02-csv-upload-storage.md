# Story: CSV Upload and Server-Side Storage

- Status: not started
- Dependency: sa-01-mock-auth

## Description
Logged-in users can upload their bank statement CSV file to the Transaction Visualizer tool. The file is parsed client-side, then the parsed transactions are sent to and held server-side, in memory, scoped to that logged-in user. Data expires 5 hours after upload and is not written to disk or any database.

Users can also reset their data at any time via a Reset Data button, which clears their stored data and returns them to the upload page.

## Acceptance Criteria
- An upload page lets a logged-in user select a CSV file with columns: Transaction Date, Description, Original Description, Parent Category, Category, Money In, Money Out, Fee, Balance.
- The CSV is parsed client-side; parsed transactions are sent to the server and stored in a new in-memory store dedicated to this tool, keyed by the logged-in user's identity.
- Stored data automatically expires 5 hours after upload (per-user), independent of session length.
- After a successful upload, the user is taken to the tool's main view (built out in later stories).
- If a user with no currently stored data visits the tool, they land on the upload page.
- A Reset Data button is available once data is loaded; clicking it clears the user's server-side data and returns them to the upload page.
- Malformed CSVs (missing required columns) are rejected with a clear error message, and no partial data is stored.

## Notes
- No persistence beyond the 5-hour in-memory window is required for this story — no database, no disk.
- The in-memory store here is dedicated to this tool, not routed through the shared `Cache` interface used by other tools.

## Open Questions
- None.
