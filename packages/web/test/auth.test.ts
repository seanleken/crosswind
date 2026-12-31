import { createTestDb, eq, getTableColumns, sql, type TestDb } from "@crosswind/db/testing";
import * as schema from "@crosswind/db/schema";
import { getAuthTables } from "better-auth/db";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { FakeEmailSender } from "../src/email/sender";
import { createAuth } from "../src/server/auth-config";

const PASSWORD = "correct horse battery";
const origin = "http://localhost:3000";

let testDb: TestDb;
let email: FakeEmailSender;
let auth: ReturnType<typeof createAuth>;
const reported: unknown[] = [];
let people = 0;
let addresses = 0;

beforeAll(async () => {
  testDb = await createTestDb();
  email = new FakeEmailSender();
  auth = createAuth({
    db: testDb.db,
    email,
    secret: "a-secret-used-only-in-these-tests",
    baseURL: origin,
    runInBackground: () => undefined,
    reportError: (error) => reported.push(error),
  });
});
afterAll(() => testDb.close());
beforeEach(() => {
  email.sent.length = 0;
  reported.length = 0;
});

/** A browser: keeps cookies. By default each request comes from a new address, so only account limits apply. */
class Browser {
  readonly cookies = new Map<string, string>();
  address: string | undefined;

  async request(path: string, body?: object) {
    const response = await auth.handler(
      new Request(path.startsWith("http") ? path : `${origin}/api/auth${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          origin,
          "content-type": "application/json",
          "x-forwarded-for": this.address ?? `10.0.${String(addresses >> 8)}.${String(addresses++ & 255)}`,
          cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        },
        ...(body && { body: JSON.stringify(body) }),
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(cookie) ?? [];
      if (/max-age=0/i.test(cookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    return {
      status: response.status,
      body: (text && response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : null) as Record<string, unknown> | null,
    };
  }

  signIn(username: string, password = PASSWORD) {
    return this.request("/sign-in/username", { username, password });
  }

  async session() {
    return (await this.request("/get-session")).body;
  }
}

const linkTo = (address: string) => /http\S+/.exec(email.latestTo(address)?.text ?? "")?.[0] ?? "";
const tokenTo = (address: string) => new URL(linkTo(address)).searchParams.get("token") ?? "";
const codeTo = (address: string) => /\b\d{6}\b/.exec(email.latestTo(address)?.text ?? "")?.[0] ?? "";

async function signUp() {
  const username = `pilot${String(++people)}`;
  const address = `${username}@example.com`;
  const browser = new Browser();
  const response = await browser.request("/sign-up/email", {
    name: username,
    username,
    email: address,
    password: PASSWORD,
  });
  return { username, address, browser, response };
}

async function verified() {
  const person = await signUp();
  await person.browser.request(linkTo(person.address));
  return person;
}

async function withCodes() {
  const person = await verified();
  await person.browser.signIn(person.username);
  expect((await person.browser.request("/two-factor/enable", { password: PASSWORD, method: "otp" })).status).toBe(200);
  return person;
}

/** Signs in with a password and asks for a code, as the sign-in page does. */
async function atCodeStep(username: string) {
  const browser = new Browser();
  const { body } = await browser.signIn(username);
  expect(body).toMatchObject({ twoFactorRedirect: true });
  expect(await browser.session()).toBeNull();
  expect((await browser.request("/two-factor/send-otp", {})).status).toBe(200);
  return browser;
}

it("has every column the installed library asks for", () => {
  const tables = getAuthTables(auth.options);
  for (const [key, { fields }] of Object.entries(tables)) {
    const table = schema[key as "user"];
    expect(Object.keys(getTableColumns(table)).sort(), key).toEqual(["id", ...Object.keys(fields)].sort());
  }
});

it("refuses sign-in until the email is verified, then accepts the username or the email", async () => {
  const { username, address, browser, response } = await signUp();
  expect(response.status).toBe(200);
  expect(await browser.session()).toBeNull();
  expect((await browser.signIn(username)).status).toBe(403);

  await browser.request(linkTo(address));
  expect(await browser.session()).toBeNull();
  expect((await browser.signIn(username.toUpperCase())).status).toBe(200);
  expect(await browser.session()).toMatchObject({ user: { username } });
  const other = new Browser();
  expect((await other.request("/sign-in/email", { email: address, password: PASSWORD })).status).toBe(200);

  await browser.request("/sign-out", {});
  expect(await browser.session()).toBeNull();
  expect(await other.session()).not.toBeNull();
});

it("refuses a taken username, a bad email and a short password", async () => {
  const { username } = await signUp();
  const attempt = (change: object) =>
    new Browser().request("/sign-up/email", {
      name: "someone",
      username: "someone",
      email: "someone@example.com",
      password: PASSWORD,
      ...change,
    });
  expect((await attempt({ username: username.toUpperCase() })).body).toMatchObject({ code: "USERNAME_IS_ALREADY_TAKEN" });
  expect((await attempt({ email: "nonsense" })).status).toBe(400);
  expect((await attempt({ password: "elevenchars" })).body).toMatchObject({ code: "PASSWORD_TOO_SHORT" });
});

it("takes only a valid username as the name, and never puts it in an email", async () => {
  const send = (body: object) => new Browser().request("/sign-up/email", { password: PASSWORD, ...body });
  const spam = "you won: http://evil.example";
  expect((await send({ email: "target@example.com", name: spam })).status).toBe(400);
  expect((await send({ email: "target@example.com", name: spam, username: spam })).status).toBe(400);
  expect(email.sent).toEqual([]);

  const sent = { email: "target@example.com", name: spam, image: spam, username: "Evil.example" };
  expect((await send(sent)).status).toBe(200);
  const [stored] = await testDb.db.select().from(schema.user).where(eq(schema.user.email, "target@example.com"));
  expect(stored).toMatchObject({ name: "Evil.example", username: "evil.example", image: null });
  await new Browser().request("/request-password-reset", { email: "target@example.com" });
  await send(sent);
  await send({ ...sent, username: "another" });
  expect(email.sent).toHaveLength(3);
  expect(JSON.stringify(email.sent)).not.toMatch(/evil/i);
});

it("reports an email that could not be sent and an unexpected error, but not a refusal", async () => {
  const { username, address } = await verified();
  await new Browser().signIn(username, "not the right password");
  expect(reported).toEqual([]);

  const failing = createAuth({
    db: testDb.db,
    email: { send: () => Promise.reject(new Error("no email today")) },
    secret: "a-secret-used-only-in-these-tests",
    baseURL: origin,
    runInBackground: (work) => void work.catch(() => undefined),
    reportError: (error) => reported.push(error),
  });
  const ask = (target: typeof auth, path: string, body: object) =>
    target.handler(
      new Request(`${origin}/api/auth${path}`, {
        method: "POST",
        headers: { origin, "content-type": "application/json", "x-forwarded-for": "10.9.9.9" },
        body: JSON.stringify(body),
      }),
    );
  expect((await ask(failing, "/request-password-reset", { email: address })).status).toBe(200);
  await expect.poll(() => reported).toEqual([new Error("no email today")]);

  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const broken = await createTestDb();
  await broken.db.execute(sql`drop table "user" cascade`);
  const down = createAuth({
    db: broken.db,
    email,
    secret: "a-secret-used-only-in-these-tests",
    baseURL: origin,
    runInBackground: () => undefined,
    reportError: (error) => reported.push(error),
  });
  expect((await ask(down, "/sign-in/username", { username, password: PASSWORD })).status).toBe(500);
  expect(reported.length).toBeGreaterThan(1);
  log.mockRestore();
  await broken.close();
});

it("answers a sign-up with a known email like any other, and tells its owner", async () => {
  const { address, response } = await signUp();
  const again = await new Browser().request("/sign-up/email", {
    name: "newcomer",
    username: "newcomer",
    email: address,
    password: PASSWORD,
  });
  expect(again.status).toBe(response.status);
  const keys = (body: Record<string, unknown> | null) => Object.keys(body?.user ?? {}).sort();
  expect(keys(again.body)).toEqual(keys(response.body));
  expect(email.latestTo(address)?.subject).toBe("You already have a Crosswind account");
});

it("answers sign-in and reset the same for accounts that do not exist", async () => {
  const { username, address } = await verified();
  const wrong = await new Browser().signIn(username, "not the right password");
  expect(wrong.status).toBe(401);
  expect(await new Browser().signIn("nobody", "not the right password")).toEqual(wrong);

  const reset = (to: string) => new Browser().request("/request-password-reset", { email: to });
  expect(await reset("nobody@example.com")).toEqual(await reset(address));
  expect(email.latestTo("nobody@example.com")).toBeUndefined();
});

it("starts a session only after the emailed code, which works once", async () => {
  const { username, address } = await withCodes();
  const browser = await atCodeStep(username);
  const code = codeTo(address);
  expect(code).toHaveLength(6);
  const stored = await testDb.db.select().from(schema.verification);
  expect(JSON.stringify(stored)).not.toContain(code);

  const second = new Browser();
  browser.cookies.forEach((value, name) => second.cookies.set(name, value));
  expect((await browser.request("/two-factor/verify-otp", { code })).status).toBe(200);
  expect(await browser.session()).not.toBeNull();
  expect((await second.request("/two-factor/verify-otp", { code })).status).not.toBe(200);
  expect(await second.session()).toBeNull();
});

it("refuses the right code after three wrong ones, or after five minutes", async () => {
  const { username, address } = await withCodes();
  const guessed = await atCodeStep(username);
  const code = codeTo(address);
  const wrong = code === "000000" ? "111111" : "000000";
  for (let i = 0; i < 3; i++) {
    expect((await guessed.request("/two-factor/verify-otp", { code: wrong })).status).toBe(401);
  }
  expect((await guessed.request("/two-factor/verify-otp", { code })).status).toBe(400);

  const late = await atCodeStep(username);
  const [newest] = await testDb.db
    .select({ left: sql<number>`extract(epoch from max(${schema.verification.expiresAt}) filter (where ${schema.verification.value} like '%:0') - now())::float` })
    .from(schema.verification);
  expect(newest?.left).toBeGreaterThan(290);
  expect(newest?.left).toBeLessThanOrEqual(300);
  await testDb.db
    .update(schema.verification)
    .set({ expiresAt: sql`now() - interval '1 second'` })
    .where(sql`${schema.verification.value} like '%:0'`);
  expect((await late.request("/two-factor/verify-otp", { code: codeTo(address) })).status).toBe(400);
  expect(await late.session()).toBeNull();
});

it("skips the code on a trusted device for 30 days, and nowhere else", async () => {
  const { username, address } = await withCodes();
  const browser = await atCodeStep(username);
  await browser.request("/two-factor/verify-otp", { code: codeTo(address), trustDevice: true });
  await browser.request("/sign-out", {});
  expect((await browser.signIn(username)).body).not.toHaveProperty("twoFactorRedirect");
  expect(await browser.session()).not.toBeNull();
  await atCodeStep(username);

  await browser.request("/sign-out", {});
  const [user] = await testDb.db.select().from(schema.user).where(eq(schema.user.username, username));
  const trusted = await testDb.db.select().from(schema.verification).where(eq(schema.verification.value, user?.id ?? ""));
  const days = Math.max(...trusted.map((t) => t.expiresAt.getTime() - Date.now())) / 86_400_000;
  expect(days).toBeGreaterThan(29.9);
  expect(days).toBeLessThanOrEqual(30);
  await testDb.db.update(schema.verification).set({ expiresAt: sql`now() - interval '1 second'` });
  expect((await browser.signIn(username)).body).toMatchObject({ twoFactorRedirect: true });
});

it("never extends the 30 days, however often the device signs in", async () => {
  const { username, address } = await withCodes();
  const browser = await atCodeStep(username);
  await browser.request("/two-factor/verify-otp", { code: codeTo(address), trustDevice: true });
  const [user] = await testDb.db.select().from(schema.user).where(eq(schema.user.username, username));
  const records = eq(schema.verification.value, user?.id ?? "");
  await testDb.db.update(schema.verification).set({ expiresAt: sql`now() + interval '1 day'` }).where(records);
  const ends = async () => (await testDb.db.select().from(schema.verification).where(records)).map((r) => r.expiresAt);
  const before = await ends();
  expect(before).toHaveLength(1);
  for (let i = 0; i < 2; i++) {
    expect((await browser.signIn(username)).body).not.toHaveProperty("twoFactorRedirect");
    expect(await ends()).toEqual(before);
  }
  await testDb.db.update(schema.verification).set({ expiresAt: sql`now() - interval '1 second'` }).where(records);
  expect((await browser.signIn(username)).body).toMatchObject({ twoFactorRedirect: true });
  // The next code still gets its full time.
  expect((await browser.request("/two-factor/send-otp", {})).status).toBe(200);
  expect((await browser.request("/two-factor/verify-otp", { code: codeTo(address) })).status).toBe(200);
});

it("ends older reset links and trusted devices when a password is reset", async () => {
  const { username, address } = await withCodes();
  const trusted = await atCodeStep(username);
  await trusted.request("/two-factor/verify-otp", { code: codeTo(address), trustDevice: true });
  const halfway = await atCodeStep(username);
  const code = codeTo(address);

  const visitor = new Browser();
  const askForLink = async () => {
    await visitor.request("/request-password-reset", { email: address });
    return tokenTo(address);
  };
  const older = await askForLink();
  const token = await askForLink();
  const newPassword = "another long password";
  expect((await visitor.request("/reset-password", { token, newPassword })).status).toBe(200);
  expect((await visitor.request("/reset-password", { token: older, newPassword: PASSWORD })).status).toBe(400);
  expect((await trusted.signIn(username, newPassword)).body).toMatchObject({ twoFactorRedirect: true });
  expect((await halfway.request("/two-factor/verify-otp", { code })).status).not.toBe(200);
});

it("renews a session from the browser, and leaves it alone when a page reads it", async () => {
  const { username, browser } = await verified();
  await browser.signIn(username);
  const [user] = await testDb.db.select().from(schema.user).where(eq(schema.user.username, username));
  const mine = eq(schema.session.userId, user?.id ?? "");
  await testDb.db.update(schema.session).set({ expiresAt: sql`now() + interval '3 days'` }).where(mine);
  const daysLeft = async () => {
    const [row] = await testDb.db.select().from(schema.session).where(mine);
    return ((row?.expiresAt.getTime() ?? 0) - Date.now()) / 86_400_000;
  };
  const cookie = [...browser.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  const headers = new Headers({ cookie });
  expect(await auth.api.getSession({ headers, query: { disableRefresh: true } })).not.toBeNull();
  expect(await daysLeft()).toBeLessThan(3.1);
  const response = await auth.handler(new Request(`${origin}/api/auth/get-session`, { headers }));
  expect(response.headers.getSetCookie().join()).toMatch(/session_token=.*Max-Age=604800/i);
  expect(await daysLeft()).toBeGreaterThan(6.9);
});

it("resets a password once, signs out every session and does not sign in", async () => {
  const { username, address, browser } = await verified();
  await browser.signIn(username);
  const visitor = new Browser();
  await visitor.request("/request-password-reset", { email: address });
  const token = tokenTo(address);
  expect(JSON.stringify(await testDb.db.select().from(schema.verification))).not.toContain(token);

  const newPassword = "another long password";
  expect((await visitor.request("/reset-password", { token, newPassword })).status).toBe(200);
  expect(await browser.session()).toBeNull();
  expect(await visitor.session()).toBeNull();
  expect((await visitor.request("/reset-password", { token, newPassword: PASSWORD })).status).toBe(400);
  expect((await visitor.signIn(username)).status).toBe(401);
  expect((await visitor.signIn(username, newPassword)).status).toBe(200);
});

it("refuses an expired reset link", async () => {
  const { address } = await verified();
  const visitor = new Browser();
  await visitor.request("/request-password-reset", { email: address });
  const token = tokenTo(address);
  await testDb.db.update(schema.verification).set({ expiresAt: sql`now() - interval '1 second'` });
  expect((await visitor.request("/reset-password", { token, newPassword: "another long password" })).status).toBe(400);
});

it("limits sign-in per name across addresses, and does not show who the name belongs to", async () => {
  const { username, address } = await verified();
  for (let i = 0; i < 10; i++) {
    expect((await new Browser().signIn(username, "not the right password")).status).toBe(401);
  }
  const byEmail = (email: string) =>
    new Browser().request("/sign-in/email", { email, password: "not the right password" });
  expect(await byEmail(address)).toEqual(await byEmail("ghost@example.com"));
  const limited = await new Browser().signIn(username);
  expect(limited.status).toBe(429);
  for (let i = 0; i < 10; i++) await new Browser().signIn("ghost", "not the right password");
  expect(await new Browser().signIn("ghost")).toEqual(limited);

  await testDb.db.update(schema.accountLimit).set({ expiresAt: sql`now() - interval '1 second'` });
  expect((await new Browser().signIn(username)).status).toBe(200);
});

it("forgets wrong passwords after a reset or a correct sign-in", async () => {
  const { username, address, browser } = await verified();
  const guess = async (times: number) => {
    for (let i = 0; i < times; i++) await new Browser().signIn(username, "not the right password");
  };
  await guess(9);
  expect((await browser.signIn(username)).status).toBe(200);
  await guess(10);
  expect((await new Browser().signIn(username)).status).toBe(429);
  await browser.request("/request-password-reset", { email: address });
  const newPassword = "another long password";
  await browser.request("/reset-password", { token: tokenTo(address), newPassword });
  expect((await new Browser().signIn(username, newPassword)).status).toBe(200);
});

it("limits password guesses in Settings, whatever other sign-in is under way", async () => {
  const { username, browser } = await withCodes();
  const other = await withCodes();
  const elsewhere = await atCodeStep(other.username);
  elsewhere.cookies.forEach((value, name) => {
    if (name.includes("two_factor")) browser.cookies.set(name, value);
  });
  expect([...browser.cookies.keys()].join()).toContain("two_factor");
  // Turning codes on used one of the ten.
  for (let i = 0; i < 9; i++) {
    expect((await browser.request("/two-factor/disable", { password: "not the right password" })).status).toBe(400);
  }
  expect((await browser.request("/two-factor/disable", { password: PASSWORD })).status).toBe(429);
  expect((await browser.request("/two-factor/enable", { password: PASSWORD, method: "otp" })).status).toBe(429);
  expect((await new Browser().signIn(username)).body).toMatchObject({ twoFactorRedirect: true });
});

it("limits codes and emails per account", async () => {
  const { username, address } = await withCodes();
  for (let i = 0; i < 5; i++) await atCodeStep(username);
  const browser = new Browser();
  await browser.signIn(username);
  expect((await browser.request("/two-factor/send-otp", {})).status).toBe(429);
  for (let i = 0; i < 10; i++) await browser.request("/two-factor/verify-otp", { code: "000000" });
  expect((await browser.request("/two-factor/verify-otp", { code: codeTo(address) })).status).toBe(429);

  const reset = (to: string) => new Browser().request("/request-password-reset", { email: to });
  const statuses = async (to: string) => {
    const all: number[] = [];
    for (let i = 0; i < 6; i++) all.push((await reset(to)).status);
    return all;
  };
  const { address: known } = await verified();
  expect(await statuses("ghost@example.com")).toEqual([200, 200, 200, 200, 200, 429]);
  // Signing up used one of this account's five.
  expect((await statuses(known)).slice(-1)).toEqual([429]);
});

it("limits sign-in, codes and resets per address", async () => {
  const cases: [string, object][] = [
    ["/sign-in/username", { username: "nobody-here", password: PASSWORD }],
    ["/sign-in/email", { email: "none@example.com", password: PASSWORD }],
    ["/two-factor/send-otp", {}],
    ["/two-factor/verify-otp", { code: "000000" }],
    ["/request-password-reset", { email: "none@example.com" }],
  ];
  const browser = new Browser();
  browser.address = "192.0.2.1";
  for (const [path, body] of cases) {
    for (let i = 0; i < 3; i++) expect((await browser.request(path, body)).status, path).not.toBe(429);
    expect((await browser.request(path, body)).status, path).toBe(429);
  }
});

it("does not say whether a username is available", async () => {
  expect((await new Browser().request("/is-username-available", { username: "pilot1" })).status).toBe(404);
});
