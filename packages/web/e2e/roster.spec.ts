import { expect, test, type Page } from "@playwright/test";

const choice = "airline=EXA&family=a320&seniority=mid";

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("generates a 28-day roster, opens a duty, and the address reproduces it", async ({ page }) => {
  await page.goto(`/generate?${choice}&base=ALB`);
  await page.getByRole("button", { name: "Generate roster" }).click();
  await expect(page).toHaveURL(/\/roster\?.*seed=\d+/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("28-day roster");

  const days = page.getByRole("region", { name: /^Week \d$/ }).getByRole("listitem");
  await expect(days).toHaveCount(28);
  await expect(days.first()).toContainText("Mon 1");
  const flying = days.filter({ hasText: "FLT" });
  const off = days.filter({ hasText: "OFF" });
  expect((await flying.count()) + (await off.count())).toBe(28);

  const totals = page.getByLabel("Totals");
  for (const label of ["Block", "Duty", "Legs", "Days off", "Nights away"]) {
    await expect(totals.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(/Seniority trip lines\. FAA Part 117 duty limits\. Profile values: \d+ evidenced/)).toBeVisible();
  expect(await overflow(page)).toBe(0);

  const main = page.getByRole("main");
  const before = await main.innerText();
  await page.reload();
  expect(await main.innerText()).toBe(before);
  const address = page.url();

  await flying.first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\d-day trip$/);
  const flights = page.getByRole("list", { name: "Day 1 flights" }).getByRole("listitem");
  await expect(flights.first()).toContainText("EX100");
  await expect(flights.first()).toContainText("AAA to BBB");
  expect(await overflow(page)).toBe(0);
  await page.getByRole("link", { name: "Back to roster" }).click();
  await expect(page).toHaveURL(address);

  await page.getByRole("button", { name: "Regenerate" }).click();
  await expect(page).not.toHaveURL(address);
});

test("says so when no legal roster exists", async ({ page }) => {
  await page.goto(`/roster?${choice}&base=CCC&seed=1`);
  await expect(page.getByRole("heading", { name: "No legal roster found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose another base" })).toBeVisible();
});

test("sends unknown choices back to a page that works", async ({ page }) => {
  await page.goto("/roster?airline=NOPE&family=x&base=y&seniority=mid&seed=1");
  await expect(page).toHaveURL(/\/generate$/);
  await page.goto(`/roster?${choice}&base=ALB&seed=abc`);
  await expect(page).toHaveURL(/\/generate$/);
  await page.goto(`/roster/trip?${choice}&base=ALB&seed=1&trip=99`);
  await expect(page).toHaveURL(/\/roster\?.*seed=1$/);
});
