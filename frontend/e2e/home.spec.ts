import { expect, test } from "@playwright/test";

test("home page shows the heading, tagline and tool card", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Arsenal");
  await expect(page.getByRole("heading", { level: 1, name: "Arsenal" })).toBeVisible();
  await expect(page.getByText("A collection of small web tools.")).toBeVisible();

  const card = page.getByRole("link", { name: "Steam Intersect" });
  await expect(card).toHaveAttribute("href", "/steam-intersect");
  await expect(card).toContainText("Find Steam games you and your friends own in common.");
});

test("following the card opens Steam Intersect, and going back returns home", async ({ page }) => {
  const description = page.locator('meta[name="description"]');
  await page.goto("/");

  await page.getByRole("link", { name: "Steam Intersect" }).click();

  await expect(page).toHaveURL("/steam-intersect");
  await expect(page).toHaveTitle("Steam Intersect | Arsenal");
  await expect(description).toHaveAttribute(
    "content",
    "Find Steam games you and your friends own in common.",
  );
  await expect(page.getByRole("heading", { level: 1, name: "Steam Intersect" })).toBeVisible();

  await page.goBack();

  await expect(page).toHaveTitle("Arsenal");
  await expect(description).toHaveAttribute("content", "A collection of small web tools.");
  await expect(page.getByRole("heading", { level: 1, name: "Arsenal" })).toBeVisible();
});

test("following the card scrolls back to the top", async ({ page }) => {
  // Short enough that both pages scroll.
  await page.setViewportSize({ width: 375, height: 120 });
  await page.goto("/");
  await page.getByRole("link", { name: "Steam Intersect" }).scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.getByRole("link", { name: "Steam Intersect" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Steam Intersect" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

for (const { path, title, description } of [
  { path: "/", title: "Arsenal", description: "A collection of small web tools." },
  {
    path: "/steam-intersect",
    title: "Steam Intersect | Arsenal",
    description: "Find Steam games you and your friends own in common.",
  },
  {
    path: "/steam-intersect/results?ids=10000000000000001,10000000000000012",
    title: "Common Games | Steam Intersect | Arsenal",
    description: "Games owned in common by the selected Steam profiles.",
  },
]) {
  test(`the HTML served for ${path} holds its own title and description`, async ({ request }) => {
    const response = await request.get(path);

    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain(`<meta name="description" content="${description}" />`);
  });
}
