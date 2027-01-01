# cr-15 - Cutover
* **Status**: Review required
* **Description**: The new app replaces the Next.js app in the repo, the pipeline and the documentation.
* **Dependencies**: cr-10

## Requirements
1. Before anything is removed, every existing behaviour and test is confirmed to have a match in the new app.
2. The Next.js app, its tests, configuration, packages and unused starter images are removed.
3. A push to main runs the .NET tests, frontend lint, typecheck and build, and the browser tests.
4. Nothing in Azure changes unless all of those checks pass, including the infrastructure step.
5. The pipeline publishes the new app as one package to the existing Web App.
6. The Azure setup runs .NET 10 on the same Linux F1 plan, with `STEAM_API_KEY` still supplied as a secret.
7. The README covers running, testing and supplying `STEAM_API_KEY` locally without committing it.
8. `CLAUDE.md`, `AGENTS.md` and `artifacts/standards.md` describe the new structure and conventions, with no Next.js guidance left.
9. The Arsenal Postman collection matches the new app's address and endpoints.
10. A clean checkout builds and passes all checks following only the README.

## Out of Scope
* Merging to main and deploying: these are for the user.
* The live check with a real `STEAM_API_KEY`: this is for the user.
* Pull request checks: the pipeline runs on main only, as today.

## Context
By this point the new app matches the old one, so the old one can go. Arsenal is hosted on a single free Azure Web App, and merging to main deploys it. Visitors should see no difference afterwards. The agreed approach, conventions and testing rules are in `artifacts/lite-workflow/cr-brief.md`.

## Notes
1. Today the infrastructure step runs in parallel with the build, so a failed test run could switch the live Web App to .NET while it still holds the old package.
2. The usage comment in the Azure setup file points to `infra/main.bicep`, but the file is in `IaC/`.
3. `postman/Steam Web API.postman_collection.json` and the old tests under `src/app.tests/` contain what appears to be a real Steam ID and vanity name. Replace them in the Postman collection with made-up values, and make sure neither remains anywhere in the repo.
