import { expect, type Locator, type Page } from "@playwright/test";

// The people below are made up; they live in backend/tests/Arsenal.FakeSteam/FakeSteamData.cs.

/** Matches the address of the lookup endpoint. */
export const LOOKUP_ADDRESS = "**/api/steam-intersect/lookup";

/** SteamID64 of the person whose lookup succeeds. */
export const USER_ID = "10000000000000001";
/** Everyone in the user's list, in the order shown. */
export const NAMES_IN_ORDER = [
  "Aardvark",
  "badger",
  "Camel",
  "Dingo",
  "Éclair",
  "Example User",
  "Falcon",
  "Gecko",
  "Heron",
  "Ibis",
  "Jackal",
  "Koala",
  "Lemur",
  "Meerkat",
  "Newt with a display name far too long to fit on one card",
];

/** The card of the person with exactly this name. */
export function card(page: Page, name: string): Locator {
  return page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
}

/** The select button on someone's card. */
export function cardButton(page: Page, name: string): Locator {
  return card(page, name).getByRole("button");
}

/** Checks the names shown, in order. */
export async function expectNames(page: Page, names: string[]): Promise<void> {
  // The first line of each card is the name.
  await expect(page.locator("li button > span:first-of-type > span:first-child")).toHaveText(names);
}

/** Enters an identity and submits it. */
export async function lookUp(page: Page, input: string): Promise<void> {
  await page.getByRole("textbox", { name: "Steam profile" }).fill(input);
  await page.getByRole("button", { name: "Find friends" }).click();
}

/** Keeps the next request to an Arsenal address waiting until the returned function is called. */
export async function holdNextRequest(page: Page, address: string): Promise<() => void> {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    address,
    async (route) => {
      await released;
      await route.continue();
    },
    { times: 1 },
  );
  return release;
}

/** Answers game icon requests in the browser, so nothing is fetched from Steam. */
export async function answerGameIcons(page: Page): Promise<void> {
  await page.route("https://media.steampowered.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>',
    }),
  );
}

/** Opens the tool and looks up the made-up user. */
export async function openFriendList(page: Page): Promise<void> {
  await page.goto("/steam-intersect");
  await lookUp(page, "example-user");
  await expectNames(page, NAMES_IN_ORDER);
}
