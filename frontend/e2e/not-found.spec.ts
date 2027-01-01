import { expect, test } from "@playwright/test";

test("an unknown address shows the not-found page with status 404", async ({ page }) => {
  const response = await page.goto("/nope");

  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("404: This page could not be found.");
  await expect(page.getByText("404 | This page could not be found.")).toBeVisible();
});
