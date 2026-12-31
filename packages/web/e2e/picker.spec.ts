import { expect, test } from "@playwright/test";

test("picks an airline, a family and a base", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "New roster" }).click();
  await expect(page.getByRole("region", { name: "Aircraft family" })).toHaveCount(0);

  await page.getByRole("link", { name: "Example Air" }).click();
  await expect(page.getByRole("region", { name: "Base" })).toHaveCount(0);
  await page.getByRole("link", { name: "A320 family" }).click();

  const bases = page.getByRole("region", { name: "Base" }).getByRole("link");
  await expect(bases).toHaveCount(3);
  await expect(page.getByText("No flights")).toHaveCount(0);
  await bases.filter({ hasText: "ALB" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.getByRole("region", { name: "Seniority" }).getByRole("link", { name: "Senior" }).click();
  await expect(page.getByRole("status")).toHaveText("EX A320 ALB senior");
  await expect(page).toHaveURL(/airline=EXA&family=a320&base=ALB&seniority=senior/);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("ignores choices that do not exist", async ({ page }) => {
  await page.goto("/generate?airline=NOPE&family=x&base=y");
  await expect(page.getByRole("link", { name: "Example Air" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("the data page lists the dataset with its source, licence and import date", async ({ page }) => {
  await page.goto("/data");
  await expect(page.getByRole("heading", { name: "Example Air" })).toBeVisible();
  await expect(page.getByText("AeroDataBox", { exact: true })).toBeVisible();
  await expect(page.getByText("2026-10-05 to 2026-10-11")).toBeVisible();
  await expect(page.getByText(/Terms of Service/)).toBeVisible();
});
