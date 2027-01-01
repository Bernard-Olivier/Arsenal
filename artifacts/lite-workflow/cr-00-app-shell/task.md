# cr-00 - App shell
* **Status**: Review required
* **Description**: The new app runs as a single site showing the home page and answers the connectivity check, with browser tests in place.
* **Dependencies**: None

## Requirements
1. The home page at `/` shows the "Arsenal" heading, its tagline and the Steam Intersect card linking to `/steam-intersect`.
2. Wording, styling, dark mode, responsive layout and favicon match today's site.
3. The HTML served for each page already contains that page's own title and description, matching today's, so link previews keep working.
4. `GET /api/test` returns 200 with the same message and an ISO UTC timestamp, in the same format as today.
5. One running app serves both the pages and the API.
6. Unknown page URLs return status 404 and show "404 | This page could not be found." in a simple page that matches the site.
7. Unknown API URLs return 404, never a web page.
8. `npm run test:e2e` runs Chromium browser tests against the real app, covering the home page, following the card to `/steam-intersect`, and the not-found page.
9. Automated backend tests cover `/api/test`.
10. The existing Next.js app still builds, tests and runs.

## Out of Scope
* Steam features: until cr-05, `/steam-intersect` shows only its title and description.
* Removing the Next.js app or changing the pipeline and Azure files (cr-15).

## Context
Arsenal is a small site hosting independent tools, being rewritten from Next.js to a C# backend and a React frontend for the same users with the same behaviour. This first task puts the new app beside the old one so later tasks can add Steam Intersect to it. External apps rely on `/api/test` to check connectivity. The agreed approach, conventions and testing rules are in `artifacts/lite-workflow/cr-brief.md`.

## Notes
1. Playwright is a dev dependency of the new frontend.
2. Today's `/api/test` answers every HTTP method with the same response, and its timestamp has milliseconds and ends in `Z`.
3. The existing root TypeScript, lint and test settings may pick up files in new folders, so check the Next.js app after adding them.
