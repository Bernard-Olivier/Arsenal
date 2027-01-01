import { expect, test, type Locator, type Page } from "@playwright/test";

// The people below are made up; they live in backend/tests/Arsenal.FakeSteam/FakeSteamData.cs.

/** SteamID64 of the person whose lookup succeeds. */
const USER_ID = "10000000000000001";
/** Everyone in the user's list, in the order shown. */
const NAMES_IN_ORDER = [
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

/** Message for input that can't be a Steam profile. */
const INVALID_INPUT_MESSAGE =
  "That doesn't look like a Steam profile. Enter a vanity name, a 17-digit SteamID64, or a steamcommunity.com profile URL.";
/** Message when Steam, or Arsenal itself, can't be reached. */
const API_FAILURE_MESSAGE = "Steam couldn't be reached. Try again in a moment.";

/** The name filter above the list. */
function filterInput(page: Page): Locator {
  return page.getByRole("searchbox", { name: "Filter friends by name" });
}

/** The card of the person with exactly this name. */
function card(page: Page, name: string): Locator {
  return page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
}

/** The select button on someone's card. */
function cardButton(page: Page, name: string): Locator {
  return card(page, name).getByRole("button");
}

/** Checks the names shown, in order. */
async function expectNames(page: Page, names: string[]): Promise<void> {
  // The first line of each card is the name.
  await expect(page.locator("li button > span:first-of-type > span:first-child")).toHaveText(names);
}

/** Enters an identity and submits it. */
async function lookUp(page: Page, input: string): Promise<void> {
  await page.getByRole("textbox", { name: "Steam profile" }).fill(input);
  await page.getByRole("button", { name: "Find friends" }).click();
}

/** Keeps the next lookup waiting until the returned function is called. */
async function holdNextLookup(page: Page): Promise<() => void> {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    "**/api/steam-intersect/lookup",
    async (route) => {
      await released;
      await route.continue();
    },
    { times: 1 },
  );
  return release;
}

/** Opens the tool and looks up the made-up user. */
async function openFriendList(page: Page): Promise<void> {
  await page.goto("/steam-intersect");
  await lookUp(page, "example-user");
  await expectNames(page, NAMES_IN_ORDER);
}

for (const { kind, input } of [
  { kind: "a vanity name", input: "example-user" },
  { kind: "a SteamID64", input: USER_ID },
  { kind: "a profile URL", input: "https://steamcommunity.com/id/example-user/" },
  { kind: "a profile URL without the scheme", input: `steamcommunity.com/profiles/${USER_ID}` },
  { kind: "an input with surrounding spaces", input: "  example-user  " },
]) {
  test(`looking up ${kind} lists the user and their friends in name order`, async ({ page }) => {
    await page.goto("/steam-intersect");

    await lookUp(page, input);

    await expectNames(page, NAMES_IN_ORDER);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}

for (const { reason, input, message } of [
  { reason: "unreadable input", input: "not a valid id!!", message: INVALID_INPUT_MESSAGE },
  {
    reason: "an unknown profile",
    input: "example-nobody",
    message: "No Steam profile found for that name or ID. Check it and try again.",
  },
  {
    reason: "a private friend list",
    input: "example-private-list",
    message:
      "That profile's friend list is private, so friends can't be listed. Make the friend list public and try again.",
  },
  { reason: "a Steam failure", input: "example-failure", message: API_FAILURE_MESSAGE },
]) {
  test(`${reason} shows its own message and clears the list`, async ({ page }) => {
    await openFriendList(page);

    await lookUp(page, input);

    await expect(page.getByRole("alert")).toHaveText(message);
    await expect(page.getByRole("listitem")).toHaveCount(0);
    await expect(filterInput(page)).toHaveCount(0);
  });
}

test("the Steam message shows when Arsenal can't be reached or answers with something else", async ({
  page,
}) => {
  await page.goto("/steam-intersect");

  await page.route("**/api/steam-intersect/lookup", (route) => route.abort());
  await lookUp(page, "example-user");
  await expect(page.getByRole("alert")).toHaveText(API_FAILURE_MESSAGE);

  for (const answer of [
    { status: 503, contentType: "text/html", body: "<h1>Service unavailable</h1>" },
    { status: 500, json: { code: "something-new" } },
    { status: 200, json: {} },
  ]) {
    // A different message first, so each answer has to bring the Steam message back.
    await page.unroute("**/api/steam-intersect/lookup");
    await lookUp(page, "not a valid id!!");
    await expect(page.getByRole("alert")).toHaveText(INVALID_INPUT_MESSAGE);

    await page.route("**/api/steam-intersect/lookup", (route) => route.fulfill(answer));
    await lookUp(page, "example-user");
    await expect(page.getByRole("alert")).toHaveText(API_FAILURE_MESSAGE);
  }
});

test("the button is disabled without input and during a lookup", async ({ page }) => {
  const release = await holdNextLookup(page);
  await page.goto("/steam-intersect");
  const input = page.getByRole("textbox", { name: "Steam profile" });
  const button = page.locator("form button");

  await expect(button).toHaveText("Find friends");
  await expect(button).toBeDisabled();
  await input.fill("   ");
  await expect(button).toBeDisabled();

  await lookUp(page, "example-user");
  await expect(button).toHaveText("Finding…");
  await expect(button).toBeDisabled();

  release();
  await expectNames(page, NAMES_IN_ORDER);
  await expect(button).toHaveText("Find friends");
  await expect(button).toBeEnabled();
});

test("going back during a lookup shows the home page", async ({ page }) => {
  await holdNextLookup(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Steam Intersect" }).click();
  await lookUp(page, "example-user");
  await expect(page.getByRole("button", { name: "Finding…" })).toBeVisible();

  await page.goBack();

  await expect(page.getByRole("heading", { level: 1, name: "Arsenal" })).toBeVisible();
});

test("Create group still works during another lookup", async ({ page }) => {
  await openFriendList(page);
  await cardButton(page, "Heron").click();
  await holdNextLookup(page);
  await lookUp(page, "example-private-list");
  await expect(page.getByRole("button", { name: "Finding…" })).toBeVisible();

  await page.getByRole("button", { name: "Create group" }).click();

  await expect(page).toHaveURL(`/steam-intersect/results?ids=${USER_ID},10000000000000018`);
  await expect(page.getByRole("textbox", { name: "Steam profile" })).toHaveCount(0);
});

test("a late reply to an earlier lookup doesn't replace the latest one", async ({ page }) => {
  const release = await holdNextLookup(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Steam Intersect" }).click();
  await lookUp(page, "example-nobody");
  await expect(page.getByRole("button", { name: "Finding…" })).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: "Steam Intersect" }).click();
  await lookUp(page, "example-user");
  await expectNames(page, NAMES_IN_ORDER);

  const lateReply = page.waitForResponse("**/api/steam-intersect/lookup");
  release();
  await (await lateReply).finished();
  // Gives the page time to act on the reply, so a wrong result would show by now.
  await page.waitForTimeout(250);

  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectNames(page, NAMES_IN_ORDER);
});

test("cards show the avatar, status and badges", async ({ page }) => {
  await openFriendList(page);

  for (const [name, status] of [
    ["badger", "Online"],
    ["Aardvark", "Busy"],
    ["Éclair", "Away"],
    ["Dingo", "Snooze"],
    ["Camel", "Looking to trade"],
    ["Falcon", "Looking to play"],
    ["Gecko", "Last online 3 hours ago"],
    ["Ibis", "Last online 1 day ago"],
    ["Jackal", "Last online just now"],
    ["Heron", "Offline"],
  ] as const) {
    await expect(card(page, name).getByText(status, { exact: true })).toBeVisible();
  }

  const avatar = card(page, "Aardvark").locator("img");
  await expect(avatar).toHaveAttribute("src", /\/avatars\/10000000000000012\.svg$/);
  await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(184);

  await expect(page.getByText("you", { exact: true })).toHaveCount(1);
  await expect(card(page, "Example User").getByText("you", { exact: true })).toBeVisible();
  await expect(page.getByText("private", { exact: true })).toHaveCount(2);
});

test("private profiles explain why they can't be selected", async ({ page }) => {
  await openFriendList(page);

  for (const name of ["Koala", "Lemur"]) {
    await expect(card(page, name).getByText("private", { exact: true })).toBeVisible();
    await expect(cardButton(page, name)).toBeDisabled();
    await expect(card(page, name)).toHaveAttribute(
      "title",
      "Game libraries are only visible on public Steam profiles, so private profiles can't be included in the comparison.",
    );
  }
  await expect(card(page, "Aardvark")).not.toHaveAttribute("title");
});

test("the filter ignores case and moves matches to the top without hiding anyone", async ({
  page,
}) => {
  await openFriendList(page);

  await filterInput(page).fill(" ER ");

  const matches = ["badger", "Example User", "Heron", "Meerkat"];
  await expectNames(page, [
    ...matches,
    ...NAMES_IN_ORDER.filter((name) => !matches.includes(name)),
  ]);

  await lookUp(page, "example-user");

  await expect(filterInput(page)).toHaveValue("");
  await expectNames(page, NAMES_IN_ORDER);
});

test("at most 10 people can be selected", async ({ page }) => {
  await openFriendList(page);
  const limitMessage = page.getByText(
    "You can select at most 10 people. Deselect someone first.",
    { exact: true },
  );

  for (const name of [
    "Aardvark",
    "badger",
    "Camel",
    "Dingo",
    "Éclair",
    "Falcon",
    "Gecko",
    "Heron",
    "Ibis",
  ]) {
    await cardButton(page, name).click();
  }
  await expect(page.getByText("10 / 10 selected", { exact: true })).toBeVisible();
  await expect(limitMessage).toHaveCount(0);

  await cardButton(page, "Jackal").click();
  await expect(limitMessage).toBeVisible();
  await expect(cardButton(page, "Jackal")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("10 / 10 selected", { exact: true })).toBeVisible();

  await cardButton(page, "Ibis").click();
  await expect(limitMessage).toHaveCount(0);
  await cardButton(page, "Jackal").click();
  await expect(cardButton(page, "Jackal")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("10 / 10 selected", { exact: true })).toBeVisible();
});

test("a group needs 2 people, and opens the results address", async ({ page }) => {
  await openFriendList(page);
  const createGroup = page.getByRole("button", { name: "Create group" });

  // The user starts out selected.
  await expect(cardButton(page, "Example User")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 / 10 selected — pick at least 2", { exact: true })).toBeVisible();
  await expect(createGroup).toBeDisabled();

  await cardButton(page, "Heron").click();
  await cardButton(page, "Aardvark").click();
  await expect(page.getByText("3 / 10 selected", { exact: true })).toBeVisible();
  await createGroup.click();

  await expect(page).toHaveURL(
    `/steam-intersect/results?ids=${USER_ID},10000000000000018,10000000000000012`,
  );

  // Going back keeps the input, the list and the selection.
  await page.goBack();
  await expect(page.getByRole("textbox", { name: "Steam profile" })).toHaveValue("example-user");
  await expectNames(page, NAMES_IN_ORDER);
  await expect(page.getByText("3 / 10 selected", { exact: true })).toBeVisible();
});
