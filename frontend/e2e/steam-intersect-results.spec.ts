import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  answerGameIcons,
  card,
  cardButton,
  expectNames,
  holdNextRequest,
  NAMES_IN_ORDER,
  openFriendList,
  USER_ID,
} from "./steam-intersect-helpers";

// The people and games below are made up; they live in
// backend/tests/Arsenal.FakeSteam/FakeSteamData.cs.

/** Owns the 4 games in `SHARED_GAMES`, like the user. */
const AARDVARK_ID = "10000000000000012";
/** Owns only some of those games. */
const HERON_ID = "10000000000000018";
/** Shares no games with anyone. */
const DINGO_ID = "10000000000000014";
/** Has a public profile with a hidden library. */
const CAMEL_ID = "10000000000000015";
/** Makes Steam fail when asked for their library. */
const FALCON_ID = "10000000000000016";
/** Has a private profile. */
const KOALA_ID = "10000000000000021";
/** An id nobody has. */
const UNKNOWN_ID = "10000000000000404";

/** Games the user shares with Aardvark, in the order shown. */
const SHARED_GAMES = ["apple Orchard", "Éclair Bakery", "Mango Racer", "Zebra Quest"];
/** Games the user shares with Heron, in the order shown. */
const HERON_GAMES = ["apple Orchard", "Mango Racer"];

/** Matches the address of the endpoint that compares libraries. */
const COMMON_GAMES_ADDRESS = "**/api/steam-intersect/common-games";

/** Message when nobody in the link can be read, or nothing can be looked up. */
const NONE_READABLE_MESSAGE =
  "None of the selected profiles could be read. Try again, or go back and pick different people.";
/** Message when an update fails. */
const UPDATE_FAILED_MESSAGE = "Couldn't update the list. Try again.";
/** Message when the user tries to leave fewer than 2 people selected. */
const LIMIT_MESSAGE = "Keep at least 2 people selected.";

/** Replies in which Arsenal is unreachable or answers with something unexpected. */
const UNUSABLE_REPLIES = [
  { problem: "no connection", reply: null },
  {
    problem: "an HTML error page",
    reply: { status: 503, contentType: "text/html", body: "<h1>Service unavailable</h1>" },
  },
  { problem: "an incomplete reply", reply: { status: 200, json: {} } },
];

test.beforeEach(({ page }) => answerGameIcons(page));

/** Address of the results page for a group. */
function resultsAddress(...ids: string[]): string {
  return `/steam-intersect/results?ids=${ids.join(",")}`;
}

/** The list item of the game with exactly this name. */
function game(page: Page, name: string): Locator {
  return page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
}

/** The line naming the people left out. */
function excludedLine(page: Page): Locator {
  return page.getByText("Excluded from the comparison:");
}

/** Checks the games shown, in order, and their count. */
async function expectGames(page: Page, names: string[]): Promise<void> {
  await expect(page.locator("li:not(:has(button)) > span")).toHaveText(names);
  await expect(
    page.getByRole("heading", { name: `${names.length} games in common`, exact: true }),
  ).toBeVisible();
}

/** Counts the comparisons requested from now on; the returned function gives the number so far. */
function countComparisons(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/steam-intersect/common-games")) count++;
  });
  return () => count;
}

/** Replaces the link's ids as in-app navigation would, without loading the page again. */
async function changeIds(page: Page, ...ids: string[]): Promise<void> {
  await page.evaluate((address) => {
    history.pushState(null, "", address);
    dispatchEvent(new PopStateEvent("popstate"));
  }, resultsAddress(...ids));
}

/** Makes every comparison fail with one of `UNUSABLE_REPLIES`. */
async function breakComparisons(
  page: Page,
  reply: (typeof UNUSABLE_REPLIES)[number]["reply"],
): Promise<void> {
  await page.route(COMMON_GAMES_ADDRESS, (route) => (reply ? route.fulfill(reply) : route.abort()));
}

test("a shared link opened directly shows the group and its games in name order", async ({
  page,
}) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID));

  await expect(page).toHaveTitle("Common Games | Steam Intersect | Arsenal");
  await expect(page.getByRole("heading", { level: 1, name: "Steam Intersect" })).toBeVisible();
  await expectNames(page, ["Aardvark", "Example User"]);
  await expect(page.getByText("2 / 2 selected in group", { exact: true })).toBeVisible();
  await expectGames(page, SHARED_GAMES);
  await expect(page.getByRole("button", { name: "Update" })).toBeDisabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("games show their icon, or a placeholder when they have none", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID));

  const icon = game(page, "Zebra Quest").locator("img");
  await expect(icon).toHaveAttribute(
    "src",
    "https://media.steampowered.com/steamcommunity/public/images/apps/9000001/zebra-icon.jpg",
  );
  await expect.poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(32);

  await expect(game(page, "Éclair Bakery").locator("img")).toHaveCount(0);
  await expect(game(page, "Éclair Bakery").locator("div")).toBeVisible();
});

test("Create group opens the results, and Back keeps the input, list and selection", async ({
  page,
}) => {
  await openFriendList(page);
  await cardButton(page, "Aardvark").click();
  await cardButton(page, "Heron").click();
  await page.getByRole("button", { name: "Create group" }).click();

  await expect(page).toHaveURL(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID));
  await expectGames(page, HERON_GAMES);
  // Changes here must not change the selection step.
  await cardButton(page, "Heron").click();
  await expect(page.getByText("2 / 3 selected in group", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Back" }).click();

  await expect(page).toHaveURL("/steam-intersect");
  await expect(page.getByRole("textbox", { name: "Steam profile" })).toHaveValue("example-user");
  await expectNames(page, NAMES_IN_ORDER);
  await expect(page.getByText("3 / 10 selected", { exact: true })).toBeVisible();
  await expect(cardButton(page, "Heron")).toHaveAttribute("aria-pressed", "true");
});

for (const { direction, leave, comeBack } of [
  {
    direction: "Back",
    // Not `click()`, which would scroll up to the link first.
    leave: (page: Page) => page.getByRole("link", { name: "Back" }).dispatchEvent("click"),
    comeBack: (page: Page) => page.goBack(),
  },
  {
    direction: "Forward",
    leave: (page: Page) => page.goBack(),
    comeBack: (page: Page) => page.goForward(),
  },
]) {
  test(`returning with the browser's ${direction} keeps the scroll position without a new request`, async ({
    page,
  }) => {
    // Short enough that the results are much taller than the loading state.
    await page.setViewportSize({ width: 375, height: 300 });
    await openFriendList(page);
    await cardButton(page, "Aardvark").click();
    await cardButton(page, "Heron").click();
    await page.getByRole("button", { name: "Create group" }).click();
    await expectGames(page, HERON_GAMES);
    const position = await page.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight);
      return scrollY;
    });
    expect(position).toBeGreaterThan(0);
    await cardButton(page, "Heron").click();
    await page.getByRole("button", { name: "Update" }).click();
    await expectGames(page, SHARED_GAMES);
    await page.evaluate((top) => scrollTo(0, top), position);
    await leave(page);
    await expectNames(page, NAMES_IN_ORDER);
    const requests = countComparisons(page);

    await comeBack(page);

    // As first opened: everyone selected, whatever was toggled or updated since.
    await expect(page.getByText("3 / 3 selected in group", { exact: true })).toBeVisible();
    await expectGames(page, HERON_GAMES);
    await expect(page.getByRole("button", { name: "Update" })).toBeDisabled();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(position);
    expect(requests()).toBe(0);
  });
}

test("Create group and a reload look up the same group again", async ({ page }) => {
  await openFriendList(page);
  await cardButton(page, "Aardvark").click();
  await page.getByRole("button", { name: "Create group" }).click();
  await expectGames(page, SHARED_GAMES);
  await page.goBack();
  const requests = countComparisons(page);

  await page.getByRole("button", { name: "Create group" }).click();
  await expectGames(page, SHARED_GAMES);
  expect(requests()).toBe(1);

  await page.reload();
  await expectGames(page, SHARED_GAMES);
  expect(requests()).toBe(2);
});

test("duplicate, blank and spaced ids are tidied up, and malformed ones are unavailable", async ({
  page,
}) => {
  const request = page.waitForRequest(COMMON_GAMES_ADDRESS);

  await page.goto(
    `/steam-intersect/results?ids=,%20${USER_ID}%20,,${USER_ID},%20,${AARDVARK_ID},not-an-id,`,
  );

  expect((await request).postDataJSON()).toEqual({ steamIds: [USER_ID, AARDVARK_ID, "not-an-id"] });
  await expectNames(page, ["Aardvark", "Example User"]);
  await expectGames(page, SHARED_GAMES);
  await expect(excludedLine(page)).toHaveText(
    "Excluded from the comparison: not-an-id (unavailable).",
  );
});

for (const query of ["", "?ids=", `?ids=${USER_ID}`, `?ids=${USER_ID},,%20${USER_ID}`]) {
  test(`fewer than 2 people asks for more without a request: "${query}"`, async ({ page }) => {
    const apiRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/")) apiRequests.push(request.url());
    });

    await page.goto(`/steam-intersect/results${query}`);

    await expect(page.getByText("Select at least 2 people to compare.")).toBeVisible();
    // Gives the page time to send a request, so a wrong one would show by now.
    await page.waitForTimeout(250);
    expect(apiRequests).toEqual([]);

    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL("/steam-intersect");
  });
}

test("the loading state shows until the games arrive", async ({ page }) => {
  const release = await holdNextRequest(page, COMMON_GAMES_ADDRESS);
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID));

  await expect(page.getByRole("status")).toHaveText("Looking up common games…");
  await expect(page.getByRole("heading", { level: 1, name: "Steam Intersect" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);

  release();
  await expectGames(page, SHARED_GAMES);
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("going back in the browser works while loading", async ({ page }) => {
  await openFriendList(page);
  await cardButton(page, "Aardvark").click();
  await holdNextRequest(page, COMMON_GAMES_ADDRESS);
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  await page.goBack();

  await expectNames(page, NAMES_IN_ORDER);
  await expect(page.getByText("2 / 10 selected", { exact: true })).toBeVisible();
});

test("people who can't be read are left out and named", async ({ page }) => {
  await page.goto(
    resultsAddress(KOALA_ID, AARDVARK_ID, CAMEL_ID, USER_ID, FALCON_ID, UNKNOWN_ID),
  );

  await expect(excludedLine(page)).toHaveText(
    `Excluded from the comparison: Koala (private profile), Camel (unavailable), Falcon (unavailable), ${UNKNOWN_ID} (unavailable).`,
  );
  await expectNames(page, ["Aardvark", "Example User"]);
  await expectGames(page, SHARED_GAMES);
  // The first person in the link who could be read.
  await expect(page.getByText("you", { exact: true })).toHaveCount(1);
  await expect(card(page, "Aardvark").getByText("you", { exact: true })).toBeVisible();
});

test("a group that shares nothing says so", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, DINGO_ID));

  await expect(page.getByText("No games are common to everyone selected.")).toBeVisible();
  await expectGames(page, []);
  await expectNames(page, ["Dingo", "Example User"]);
});

test("a group nobody can be read from shows a message and a way back", async ({ page }) => {
  await page.goto(resultsAddress(KOALA_ID, CAMEL_ID));

  await expect(page.getByRole("alert")).toHaveText(NONE_READABLE_MESSAGE);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL("/steam-intersect");
});

for (const { problem, reply } of UNUSABLE_REPLIES) {
  test(`opening results with ${problem} shows the same message`, async ({ page }) => {
    await breakComparisons(page, reply);

    await page.goto(resultsAddress(USER_ID, AARDVARK_ID));

    await expect(page.getByRole("alert")).toHaveText(NONE_READABLE_MESSAGE);
    await expect(page.getByRole("link", { name: "Back" })).toBeVisible();
  });

  test(`updating with ${problem} keeps the excluded line, and can be retried`, async ({ page }) => {
    await page.goto(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID, KOALA_ID));
    await expectGames(page, HERON_GAMES);
    await cardButton(page, "Heron").click();
    await breakComparisons(page, reply);
    const update = page.getByRole("button", { name: "Update" });

    await update.click();

    await expect(page.getByText(UPDATE_FAILED_MESSAGE, { exact: true })).toBeVisible();
    await expectGames(page, []);
    await expect(excludedLine(page)).toHaveText(
      "Excluded from the comparison: Koala (private profile).",
    );

    await page.unroute(COMMON_GAMES_ADDRESS);
    await update.click();

    await expectGames(page, SHARED_GAMES);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(update).toBeDisabled();
  });
}

test("a failed update that says who was left out replaces the excluded line", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID, KOALA_ID));
  await cardButton(page, "Heron").click();
  await breakComparisons(page, {
    status: 502,
    json: {
      code: "api-failure",
      excluded: [
        { label: USER_ID, reason: "unavailable" },
        { label: AARDVARK_ID, reason: "unavailable" },
      ],
    },
  });

  await page.getByRole("button", { name: "Update" }).click();

  await expect(page.getByText(UPDATE_FAILED_MESSAGE, { exact: true })).toBeVisible();
  await expect(excludedLine(page)).toHaveText(
    `Excluded from the comparison: ${USER_ID} (unavailable), ${AARDVARK_ID} (unavailable).`,
  );
});

test("people can be toggled, but never below 2", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID));
  const limitMessage = page.getByText(LIMIT_MESSAGE, { exact: true });
  const update = page.getByRole("button", { name: "Update" });
  await expectGames(page, HERON_GAMES);
  await expect(update).toBeDisabled();

  await cardButton(page, "Heron").click();
  await expect(cardButton(page, "Heron")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("2 / 3 selected in group", { exact: true })).toBeVisible();
  await expect(update).toBeEnabled();
  // The games only change on Update.
  await expectGames(page, HERON_GAMES);
  await expect(limitMessage).toHaveCount(0);

  await cardButton(page, "Aardvark").click();
  await expect(limitMessage).toBeVisible();
  await expect(cardButton(page, "Aardvark")).toHaveAttribute("aria-pressed", "true");

  await cardButton(page, "Heron").click();
  await expect(limitMessage).toHaveCount(0);
  await expect(page.getByText("3 / 3 selected in group", { exact: true })).toBeVisible();
  // Back to the selection the games were found for.
  await expect(update).toBeDisabled();
});

test("Update reads Loading… while it works, then shows the new games", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID));
  await cardButton(page, "Heron").click();
  const release = await holdNextRequest(page, COMMON_GAMES_ADDRESS);

  await page.getByRole("button", { name: "Update" }).click();

  await expect(page.getByRole("button", { name: "Loading…" })).toBeDisabled();
  await expectGames(page, HERON_GAMES);

  release();
  await expectGames(page, SHARED_GAMES);
  await expect(page.getByRole("button", { name: "Update" })).toBeDisabled();
});

test("someone toggled during an update can be updated afterwards", async ({ page }) => {
  await page.goto(resultsAddress(USER_ID, AARDVARK_ID, HERON_ID));
  await cardButton(page, "Heron").click();
  const release = await holdNextRequest(page, COMMON_GAMES_ADDRESS);
  const update = page.getByRole("button", { name: "Update" });
  await update.click();
  await expect(page.getByRole("button", { name: "Loading…" })).toBeVisible();

  await cardButton(page, "Heron").click();
  release();

  // The reply is for the group without Heron.
  await expectGames(page, SHARED_GAMES);
  await expect(update).toBeEnabled();
  await update.click();
  await expectGames(page, HERON_GAMES);
});

for (const { change, leaves } of [
  { change: "after leaving the page", leaves: true },
  { change: "after the link's ids change", leaves: false },
]) {
  /** Opens another group while a request is held, then checks that the late reply changes nothing. */
  async function openAnotherGroupAndRelease(page: Page, release: () => void): Promise<void> {
    if (leaves) {
      await page.goBack();
      await expectNames(page, NAMES_IN_ORDER);
    }
    await changeIds(page, USER_ID, AARDVARK_ID);
    await expectGames(page, SHARED_GAMES);

    release();
    // Gives the page time to act on the reply, so a wrong result would show by now.
    await page.waitForTimeout(250);

    await expectNames(page, ["Aardvark", "Example User"]);
    await expectGames(page, SHARED_GAMES);
    await expect(page.getByRole("button", { name: "Update" })).toBeDisabled();
    await expect(page.getByRole("alert")).toHaveCount(0);
  }

  test(`a late reply to the first load is ignored ${change}`, async ({ page }) => {
    await openFriendList(page);
    await cardButton(page, "Heron").click();
    const release = await holdNextRequest(page, COMMON_GAMES_ADDRESS);
    await page.getByRole("button", { name: "Create group" }).click();
    await expect(page.getByRole("status")).toBeVisible();

    await openAnotherGroupAndRelease(page, release);
  });

  test(`a late reply to an update is ignored ${change}`, async ({ page }) => {
    await openFriendList(page);
    await cardButton(page, "Heron").click();
    await cardButton(page, "Dingo").click();
    await page.getByRole("button", { name: "Create group" }).click();
    await expectGames(page, []);
    await cardButton(page, "Dingo").click();
    const release = await holdNextRequest(page, COMMON_GAMES_ADDRESS);
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page.getByRole("button", { name: "Loading…" })).toBeVisible();

    await openAnotherGroupAndRelease(page, release);
  });
}
