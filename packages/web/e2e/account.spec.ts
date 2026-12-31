import { createHash } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { codeIn, emailTo, linkIn } from "./emails";

const PASSWORD = "correct horse battery";
const NEW_PASSWORD = "another long password";

/** Each test comes from its own address, so tests do not share a rate limit. */
const test = base.extend({
  extraHTTPHeaders: async ({}, provide, info) => {
    const hash = createHash("sha256").update(`${info.testId}${String(info.retry)}`).digest();
    await provide({ "x-forwarded-for": `10.${[...hash.subarray(0, 3)].join(".")}` });
  },
});

async function signIn(page: Page, name: string, password: string) {
  await page.getByLabel("Username or email").fill(name);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

test("sign up, verify, sign in, turn on codes, sign in with a code, reset the password", async ({ page }, info) => {
  const username = `pilot_${info.project.name}`;
  const address = `${username}@example.com`;
  const heading = page.getByRole("heading", { level: 1 });

  await page.goto("/settings");
  await expect(page).toHaveURL(/\/sign-in$/);
  await noOverflow(page);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(heading).toHaveText("Create an account");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading).toHaveText("Check your email");

  await page.getByRole("link", { name: "Go to sign in" }).click();
  await signIn(page, username, PASSWORD);
  await expect(page.getByText("Confirm your email first.")).toBeVisible();
  await page.route("**/api/auth/sign-in/**", (route) => route.fulfill({ status: 403, json: { code: "INVALID_ORIGIN" } }));
  await signIn(page, username, PASSWORD);
  await expect(page.getByText("Something went wrong. Try again.")).toBeVisible();
  await page.unroute("**/api/auth/sign-in/**");
  await page.goto(linkIn(await emailTo(address, "Confirm your email")));
  await expect(page.getByText("Your email is confirmed.")).toBeVisible();
  const renewed = page.waitForResponse("**/api/auth/get-session");
  await signIn(page, address, PASSWORD);
  await expect(heading).toHaveText("New roster");
  expect((await renewed).status()).toBe(200);

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Turn on emailed codes" }).click();
  await expect(page.getByRole("heading", { name: "Emailed codes are on" })).toBeVisible();
  await noOverflow(page);
  await page.route("**/api/auth/sign-out", (route) => route.abort());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("You are still signed in. Try again.")).toBeVisible();
  await page.unroute("**/api/auth/sign-out");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await signIn(page, username, PASSWORD);
  await expect(heading).toHaveText("Check your email");
  await noOverflow(page);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/sign-in/code");
  const code = codeIn(await emailTo(address, "sign-in code"));
  await page.getByLabel("Code").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText("That code is not right. 2 attempts left.")).toBeVisible();
  await page.route("**/api/auth/two-factor/send-otp", (route) => route.abort());
  await page.getByRole("button", { name: "Send a new code" }).click();
  await expect(page.getByText("Something went wrong. Try again.")).toBeVisible();
  await page.unroute("**/api/auth/two-factor/send-otp");
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(heading).toHaveText("New roster");
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(heading).toHaveText("Reset your password");
  await page.getByLabel("Email").fill(address);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(heading).toHaveText("Check your email");
  await page.goto(linkIn(await emailTo(address, "Reset your")));
  await page.getByLabel("New password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  await signIn(page, username, NEW_PASSWORD);
  await expect(heading).toHaveText("Check your email");
});

test("refuses an unknown account without saying it does not exist", async ({ page }) => {
  await page.goto("/sign-in");
  await signIn(page, "nobody", PASSWORD);
  await expect(page.getByText("That username and password don't match.")).toBeVisible();
});

test("shows visitors nothing but the way in", async ({ page, request }) => {
  const roster = "airline=EXA&family=a320&base=ALB&seniority=mid&seed=1";
  for (const path of ["/generate", "/data", "/settings", `/roster?${roster}`, `/roster/trip?${roster}&trip=1`]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toBe("/sign-in");
    expect(await response.text(), path).not.toMatch(/EX100|Example Air/);
    // A cookie that is no longer good is no better than none.
    const stale = await request.get(path, { maxRedirects: 0, headers: { cookie: "better-auth.session_token=old.signature" } });
    expect(stale.headers().location, path).toBe("/sign-in");
  }
  await page.goto("/");
  await noOverflow(page);
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});
