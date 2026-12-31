import { expect, test } from "@playwright/test";

test("the health page shows a value from the database, in the design system", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "System health" }).click();
  await expect(page.getByRole("heading", { name: "System health" })).toBeVisible();
  await expect(page.getByText("ok", { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d{4}Z$/)).toBeVisible();

  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(23, 21, 20)");
  await expect(page.getByRole("heading")).toHaveCSS("font-family", /Space Grotesk/);
  await expect(page.getByText(/^\d{4}Z$/)).toHaveCSS("font-family", /IBM Plex Mono/);
  await expect(page.locator("dl")).toHaveCSS("border-radius", "28px");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("the deliberate error needs its token", async ({ request }) => {
  expect((await request.get("/api/debug-error")).status()).toBe(404);
  expect((await request.get("/api/debug-error?token=wrong")).status()).toBe(404);
  expect((await request.get("/api/debug-error?token=e2e")).status()).toBe(500);
});
