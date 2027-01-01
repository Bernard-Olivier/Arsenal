# cr-10 - Common games
* **Status**: Review required
* **Description**: A group sees the games they all own, from a selection or a shared link, and can adjust who is included.
* **Dependencies**: cr-05

## Requirements
1. Opening `/steam-intersect/results?ids=…` works both from "Create group" and directly as a shared link.
2. Duplicate and blank ids in the link are ignored.
3. The HTML served for the results page already contains its own title, "Common Games | Steam Intersect | Arsenal", and its description, matching today's.
4. Wording, styling, dark mode and responsive layout match today's page.
5. Fewer than 2 ids shows "Select at least 2 people to compare." with the Back link.
6. The loading state "Looking up common games…" shows while results are fetched.
7. Games owned by everyone included are listed alphabetically, with icon or placeholder, and a count.
8. When no games are shared, "No games are common to everyone selected." shows.
9. Profiles that can't be read are left out and named, with "(private profile)" or "(unavailable)", without failing the rest.
10. If no profile can be read, today's "None of the selected profiles could be read…" message and the Back link show.
11. If Arsenal itself can't be reached or the server has no API key, opening results shows that same message and Back link.
12. People can be toggled in and out, never below 2, with today's limit message.
13. "Update" is enabled only when the selection differs from the games shown, and reads "Loading…" while working.
14. A failed update, including when Arsenal can't be reached, shows "Couldn't update the list. Try again."
15. Back returns to the selection step with the previous lookup and selection still there.
16. Game library responses are reused for 5 minutes.
17. The API key never appears in anything sent to the browser or in the logs, including when Steam fails.
18. The existing tests for common games and game libraries are carried over to the backend, with endpoint tests against the fake Steam.
19. Browser tests cover a shared link opened directly, excluded profiles, toggling and Update, and the loading, empty and error states.
20. The existing Next.js app still builds, tests and runs.

## Out of Scope
* The `artifacts/todo.md` item.
* A new cap on the number of ids in a shared link: there is none today.

## Context
This is the second step of Steam Intersect: comparing the game libraries of the chosen group. People share the results link with friends, so it must work when opened directly, with no earlier lookup. Some profiles hide their games, and the comparison carries on without them. Behaviour and wording must match today's app. The agreed approach, conventions and testing rules are in `artifacts/lite-workflow/cr-brief.md`.

## Notes
1. The "you" badge goes to the first readable profile in the link, as today.
2. Opening a link with different ids resets the group and its games.
3. Today the games list is sorted on the server with JavaScript's `localeCompare`. The new list should match that order. Sorting in the browser is suggested, as the friend list does; settle it in this task's plan.
4. Ids in a link that aren't 17 digits are never sent to Steam; they show as "(unavailable)" under their raw text. Spaces around ids are ignored. Today both are sent to Steam as they are.
5. Update stays enabled after a failed update, so "Try again" works. Today it stays disabled until someone is toggled.
6. When an update can't reach Arsenal, the failure message shows with "0 games in common", and the excluded line stays as it was. Today the page crashes.
