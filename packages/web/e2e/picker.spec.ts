import { expect } from "@playwright/test";
import { test } from "./signed-in";

test("asks for an airline, a family, a base and a seniority, one step at a time", async ({ page }) => {
  const question = page.getByRole("heading", { level: 2 });
  const next = page.getByRole("button", { name: "Continue" });
  const steps = page.getByRole("navigation", { name: "Steps" });

  // The front page leads straight into the app.
  await page.goto("/");
  await expect(page).toHaveURL(/\/generate$/);
  await expect(question).toHaveText("Which airline?");
  // The only airline is already selected.
  await expect(page.getByRole("radio", { name: "Example Air" })).toBeChecked();
  await next.click();

  await expect(question).toHaveText("Which aircraft family?");
  await expect(steps.getByRole("link", { name: "Airline EX" })).toBeVisible();
  await page.getByText("A320 family").click();
  await next.click();

  await expect(question).toHaveText("Which base?");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await next.click();
  await expect(question).toHaveText("Which base?");
  await page.getByText("ALB", { exact: true }).click();
  await next.click();

  await expect(question).toHaveText("How senior?");
  await page.getByText("Senior", { exact: true }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  // Changing an earlier answer keeps the others that still fit.
  await steps.getByRole("link", { name: "Base ALB" }).click();
  await expect(page.getByRole("radio", { name: /ALB/ })).toBeChecked();
  await next.click();
  await page.getByText("Senior", { exact: true }).click();
  await page.getByRole("button", { name: "Generate roster" }).click();
  await expect(page).toHaveURL(/\/roster\?.*airline=EXA&family=a320&base=ALB&seniority=senior&seed=\d+/);
});

test("asks again for choices that do not exist", async ({ page }) => {
  await page.goto("/generate?airline=NOPE&family=x&base=y&step=seniority");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Which airline?");
});

test("the data page lists the dataset with its source, licence and import date", async ({ page }) => {
  await page.goto("/data");
  await expect(page.getByRole("heading", { name: "Example Air" })).toBeVisible();
  await expect(page.getByText("AeroDataBox", { exact: true })).toBeVisible();
  await expect(page.getByText("2026-10-05 to 2026-10-11")).toBeVisible();
  await expect(page.getByText(/Terms of Service/)).toBeVisible();
});
