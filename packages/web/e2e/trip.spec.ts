import { expect, test } from "@playwright/test";

const choice = "airline=EXA&family=a320";

test("generates a trip that starts and ends at base, and the address reproduces it", async ({ page }) => {
  await page.goto(`/generate?${choice}&base=ALB`);
  await page.getByRole("button", { name: "Generate trip" }).click();
  await expect(page).toHaveURL(/\/trip\?.*seed=\d+/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\d-day trip$/);

  const routes = page.getByRole("list", { name: /flights/ }).getByRole("listitem").getByText(/^[A-Z]{3} to [A-Z]{3}$/);
  const all = await routes.allTextContents();
  expect(all.length).toBeGreaterThanOrEqual(2);
  expect(all.at(-1)?.slice(-3)).toBe(all[0]?.slice(0, 3));
  await expect(page.getByText("FAA Part 117 duty limits")).toBeVisible();

  const main = page.getByRole("main");
  const before = await main.innerText();
  await page.reload();
  expect(await main.innerText()).toBe(before);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  const address = page.url();
  await page.getByRole("button", { name: "Generate another" }).click();
  await expect(page).not.toHaveURL(address);
});

test("says so when no legal trip exists", async ({ page }) => {
  await page.goto(`/trip?${choice}&base=CCC&seed=1`);
  await expect(page.getByRole("heading", { name: "No legal trip found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose another base" })).toBeVisible();
});

test("sends unknown choices back to the picker", async ({ page }) => {
  await page.goto("/trip?airline=NOPE&family=x&base=y&seed=1");
  await expect(page).toHaveURL(/\/generate$/);
  await page.goto(`/trip?${choice}&base=ALB&seed=abc`);
  await expect(page).toHaveURL(/\/generate$/);
});
