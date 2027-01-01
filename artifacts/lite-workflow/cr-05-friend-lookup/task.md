# cr-05 - Friend lookup
* **Status**: Review required
* **Description**: A user looks up a Steam profile, sees their friends, and filters and selects who to compare.
* **Dependencies**: cr-00

## Requirements
1. `/steam-intersect` keeps its wording, styling, dark mode and responsive layout.
2. The HTML served for `/steam-intersect` already contains its own title, "Steam Intersect | Arsenal", and its description, matching today's.
3. Lookup accepts a vanity name, a SteamID64, or a steamcommunity.com profile URL with or without the scheme, ignoring surrounding spaces.
4. The four failures keep their exact messages: invalid input, not found, private friend list, and Steam unreachable.
5. If Arsenal itself can't be reached or the server has no API key, the Steam unreachable message shows.
6. The button is disabled when the input is empty, and is disabled and reads "Finding…" during a lookup.
7. The list shows the user and their friends in name order, with avatar, online status or "Last online … ago", and the "you" and "private" badges.
8. Private profiles can't be selected and keep their tooltip.
9. The user is pre-selected after a successful lookup.
10. The name filter ignores case and moves matches to the top without hiding anyone.
11. At most 10 people can be selected, with today's counter text and limit message.
12. "Create group" is disabled below 2 selected and opens `/steam-intersect/results?ids=…` with the selected ids.
13. Profile and vanity-name responses are reused for 5 minutes, while friend lists are always fetched fresh.
14. The API key never appears in anything sent to the browser or in the logs, including when Steam fails.
15. The existing tests for identity parsing, caching, lookup, offline durations and the Steam calls used here are carried over to the backend.
16. Endpoint tests run against a fake Steam.
17. Browser tests cover lookup by each input type, every error message, filtering and both selection limits.
18. Browser tests need no API key and use only made-up profiles.
19. The existing Next.js app still builds, tests and runs.

## Out of Scope
* The results page (cr-10): "Create group" goes to the right address but shows no results yet.
* Passing Steam images through Arsenal: browsers load them directly from Steam.

## Context
Steam Intersect helps friends find games they all own. This task covers its first step: entering a Steam identity and choosing a group of 2-10 people. It also brings in the connection to Steam and the fake Steam that cr-10 builds on. Behaviour and wording must match today's app. The agreed approach, conventions and testing rules are in `artifacts/lite-workflow/cr-brief.md`.

## Notes
1. The backend works out the "Last online" duration text, so its existing tests can be carried over and no frontend unit tests are needed.
2. Friend lists are not cached today on purpose, so newly added friends appear on the next lookup.
3. Steam receives the API key in the request address, so default request logging could expose it.
4. A failed lookup clears the list, and a new lookup clears the filter, as today.
5. With no API key, clearly invalid input still shows the invalid-input message, because it needs no call to Steam; any valid input shows the Steam unreachable message.
