const http = require("http");
const { test, expect } = require("@playwright/test");

const apiURL = process.env.SPECMINE_E2E_API_URL || "http://127.0.0.1:18000";
const apiOrigin = new URL(apiURL).origin;

// Set SPECMINE_E2E_EMAIL_CODES=on when the API runs with EMAIL_CODES=on.
const emailCodes = process.env.SPECMINE_E2E_EMAIL_CODES === "on";

// Stands in for the email service. Start the API with BREVO_API_KEY and EMAIL_FROM
// set to anything, and BREVO_API_URL=http://127.0.0.1:18025.
const sentCodes = new Map();
const mailServer = http.createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => { body += chunk; });
  request.on("end", () => {
    const { to, textContent } = JSON.parse(body);
    sentCodes.set(to[0].email, textContent.match(/\b\d{6}\b/)[0]);
    response.writeHead(201, { "Content-Type": "application/json" }).end("{}");
  });
});
const enterCode = async (page, email) => {
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("Code", { exact: true }).fill(sentCodes.get(email));
  await page.getByRole("button", { name: "Verify email" }).click();
};
test.afterAll(() => new Promise((resolve) => mailServer.close(resolve)));

test.beforeAll(async () => {
  await new Promise((resolve, reject) => mailServer.once("error", reject).listen(18025, "127.0.0.1", resolve));
  const response = await fetch(`${apiURL}/api/health`);
  if (!response.ok) throw new Error(`Local SpecMine API health check returned ${response.status}`);
});

// The API allows 120 device requests a minute, and one test can use up to 60 of them.
test.beforeEach(async ({}, testInfo) => {
  const { headers } = await fetch(`${apiURL}/api/devices?limit=1`);
  if (Number(headers.get("ratelimit-remaining")) >= 60) return;
  const waitMs = Math.max(0, Number(headers.get("ratelimit-reset")) * 1000 - Date.now()) + 500;
  testInfo.setTimeout(testInfo.timeout + waitMs);
  await new Promise((resolve) => setTimeout(resolve, waitMs));
});

test("real API session, catalog, library, share URL, responsive layout, and accessible controls", async ({ page, request }, testInfo) => {
  const pageErrors = [];
  const consoleErrors = [];
  const apiFailures = [];
  const failedExternalRequests = [];

  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  // Leaving a page cancels its open requests, which would count as API failures below.
  const pendingApiRequests = new Set();
  page.on("request", (requestEvent) => {
    if (new URL(requestEvent.url()).origin !== apiOrigin) return;
    pendingApiRequests.add(requestEvent);
    lastApiActivity = Date.now();
  });
  page.on("requestfinished", (requestEvent) => {
    if (pendingApiRequests.delete(requestEvent)) lastApiActivity = Date.now();
  });
  // Requests start just after a page appears, so it has to stay quiet for a moment too.
  let lastApiActivity = Date.now();
  const waitForApi = () => expect.poll(() => pendingApiRequests.size === 0 && Date.now() - lastApiActivity > 400).toBe(true);
  page.on("requestfailed", (requestEvent) => {
    pendingApiRequests.delete(requestEvent);
    const failure = { url: requestEvent.url(), error: requestEvent.failure()?.errorText };
    if (new URL(requestEvent.url()).origin === apiOrigin) apiFailures.push(failure);
    else failedExternalRequests.push(failure);
  });

  const catalogResponse = await request.get(`${apiURL}/api/devices?category=phones&limit=4&sort=price_asc`);
  expect(catalogResponse.ok()).toBeTruthy();
  const catalog = await catalogResponse.json();
  expect(catalog.data.length).toBeGreaterThanOrEqual(2);
  const [first, second] = catalog.data;

  const email = `playwright-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Name").fill("Browser Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("SpecMineBrowserTest2026!");
  await page.getByLabel("Confirm Password", { exact: true }).fill("SpecMineBrowserTest2026!");
  await page.getByRole("button", { name: "Register" }).click();
  if (emailCodes) await enterCode(page, email);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "What do you need it for?" })).toBeVisible();
  await waitForApi();

  const sessionCookie = (await page.context().cookies()).find((cookie) => cookie.name === "auth_session");
  expect(sessionCookie?.httpOnly).toBeTruthy();
  const currentUserResponsePromise = page.waitForResponse((response) =>
    response.url() === `${apiURL}/api/auth/me` && response.status() === 200
  );
  await page.reload();
  expect((await currentUserResponsePromise).ok()).toBeTruthy();

  await expect(page.getByRole("heading", { name: "What do you need it for?" })).toBeVisible();
  await waitForApi();

  const searchValue = String(first.model).split(" ").at(-1);
  await page.goto(`/devices?search=${encodeURIComponent(searchValue)}&availability=available&sort=price_asc`);
  await expect(page.getByText(`Search results for "${searchValue}"`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`search=${encodeURIComponent(searchValue)}.*availability=available`));
  const accessibleControlIssues = await page.locator("input, select, textarea").evaluateAll((controls) =>
    controls.filter((control) => !control.labels?.length && !control.getAttribute("aria-label") && !control.getAttribute("aria-labelledby"))
      .map((control) => `${control.tagName.toLowerCase()}#${control.id || "(no id)"}`)
  );
  expect(accessibleControlIssues).toEqual([]);

  await waitForApi();
  await page.goto("/devices");
  const cards = page.locator("article");
  await expect(cards).toHaveCount(24);
  const favoriteLabel = await cards.first().locator("h3").innerText();
  await page.getByRole("button", { name: "Save to Library" }).first().click();
  await expect(page.getByRole("button", { name: "Saved to Library" }).first()).toBeVisible();
  await page.getByRole("button", { name: /Load More Devices/ }).click();
  // IntersectionObserver may fetch more than one batch when the sentinel stays
  // in the viewport (notably in WebKit); require that pagination advances.
  await expect.poll(() => cards.count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(48);

  await waitForApi();
  await page.goto(`/compare?devices=${encodeURIComponent(`${first.id},${second.id}`)}`);
  await expect(page.getByRole("heading", { name: "Comparison Results" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share link" })).toBeEnabled();
  await page.getByRole("button", { name: "Save comparison" }).click();
  await expect(page.getByText("Saved to your library.")).toBeVisible();
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByText(/Comparison link copied\.|devices=/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`devices=${encodeURIComponent(`${first.id},${second.id}`)}`));

  await waitForApi();
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "Your library" })).toBeVisible();
  const favorites = page.locator("section").filter({ has: page.getByRole("heading", { name: "Favorite devices" }) }).last();
  const comparisons = page.locator("section").filter({ has: page.getByRole("heading", { name: "Saved comparisons" }) }).last();
  await expect(favorites.getByText(favoriteLabel, { exact: false })).toBeVisible();
  await expect(comparisons.getByText("2 devices")).toBeVisible();

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);

  await testInfo.attach("browser-diagnostics.json", {
    body: JSON.stringify({ pageErrors, consoleErrors, apiFailures, failedExternalRequests }, null, 2),
    contentType: "application/json",
  });
  console.log(`${testInfo.project.name} diagnostics: ${JSON.stringify({ pageErrors: pageErrors.length, consoleErrors, apiFailures, failedExternalRequests })}`);
  expect(pageErrors).toEqual([]);
  expect(apiFailures).toEqual([]);
  const unexpectedConsoleErrors = consoleErrors.filter((message) =>
    !message.includes("401 (Unauthorized)") && !message.includes("ERR_NETWORK_ACCESS_DENIED")
  );
  expect(unexpectedConsoleErrors).toEqual([]);
});

test("finder, guides, and device insights lead a buyer from needs to a comparison", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const expectNoSidewaysScroll = async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  };

  await page.goto("/");
  await expectNoSidewaysScroll();
  await page.getByRole("link", { name: /Battery that lasts/ }).click();
  await expect(page).toHaveURL(/\/finder\?.*needs=battery/);
  const results = page.locator("ol > li");
  await expect(results).toHaveCount(10);

  const batteries = (await results.locator("ul li").allInnerTexts()).map((text) => Number(text.replace(/[^0-9]/g, "")));
  expect(batteries).toEqual([...batteries].sort((first, second) => second - first));

  await page.getByRole("button", { name: "Small and easy to hold" }).click();
  await expect(page).toHaveURL(/needs=battery%2Ccompact/);
  await expectNoSidewaysScroll();

  await results.nth(0).getByRole("button", { name: "Add to Compare" }).click();
  await results.nth(1).getByRole("button", { name: "Add to Compare" }).click();
  await expect(page.getByRole("link", { name: /Compare your 2 picks/ })).toBeVisible();

  await results.first().getByRole("link").click();
  await expect(page.getByRole("heading", { name: "How it compares at this price" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check before you buy" })).toBeVisible();
  await expectNoSidewaysScroll();

  await page.getByRole("link", { name: "How to choose a phone" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "How to choose a phone" })).toBeVisible();
  await page.getByRole("link", { name: "Battery capacity" }).click();
  await expect(page).toHaveURL(/\/specs#battery$/);
  await expect(page.locator("#battery")).toBeInViewport();
  await expectNoSidewaysScroll();

  await page.goto("/guides/not-a-guide");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("search covers every category and accepts full names", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("textbox", { name: "Search by brand or model" });
  await search.fill("MacBook");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=MacBook/);
  await expect(page.getByRole("heading", { name: "Laptops" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /MacBook Air/ })).toBeVisible();

  await search.fill("iPad");
  await search.press("Enter");
  await expect(page.getByRole("heading", { name: "Tablets" })).toBeVisible();

  await page.goto("/");
  await search.fill("Samsung Galaxy S24");
  await page.getByRole("button", { name: "Samsung Galaxy S24", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Galaxy S24", exact: true })).toBeVisible();

  await page.goto("/search?q=Apple%20iPhone%2011");
  await expect(page.getByRole("status")).toContainText('results for "Apple iPhone 11"');

  await page.goto("/search?q=s24%20samsung");
  await page.getByRole("link", { name: "Samsung Galaxy S24", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Galaxy S24", exact: true })).toBeVisible();
});

test("a phone screen opens on the page itself, not the category menu", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto("/devices");
  await expect(page.getByRole("heading", { level: 1, name: "Phones" })).toBeInViewport();
  await expect(page.locator("footer")).not.toBeInViewport();
  await page.getByRole("navigation", { name: "Device categories" }).getByRole("link", { name: "Tablets" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tablets" })).toBeInViewport();
});

test("going back to a long list keeps the loaded devices and the place in it", async ({ page }) => {
  await page.goto("/devices?page=4");
  const cards = page.locator("article");
  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(96);
  const names = await cards.locator("h3").allInnerTexts();
  const firstName = names[0];

  await cards.nth(60).scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
  const before = await page.evaluate(() => window.scrollY);
  await cards.nth(60).locator("h3").click();
  await expect(page).toHaveURL(/\/devices\/[^?]+$/);
  await page.goBack();

  await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(96);
  expect(await cards.first().locator("h3").innerText()).toBe(firstName);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(200);
});

test("brand pages and comparisons help narrow down a choice", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const expectNoSidewaysScroll = async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  };

  await page.goto("/devices");
  await page.getByRole("button", { name: "Under Rs 20,000" }).click();
  await expect(page).toHaveURL(/maxPrice=20000/);
  await expectNoSidewaysScroll();

  await page.goto("/brands");
  await page.getByRole("link", { name: "Samsung", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Samsung" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where to start" })).toBeVisible();
  await page.getByRole("button", { name: "Tablets", exact: true }).click();
  await expect(page).toHaveURL(/category=tablets/);
  await expect(page.getByRole("heading", { name: "All tablets" })).toBeVisible();
  await expect(page.locator("article h3").first()).toContainText("Tab");
  await expectNoSidewaysScroll();

  await page.goto("/brands/not-a-brand");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await page.goto("/compare");
  await page.getByRole("button", { name: /Both around Rs 20,000/ }).click();
  await expect(page).toHaveURL(/devices=/);
  await expect(page.getByRole("heading", { name: "Which one suits you?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Pick the .+ for$/ })).toHaveCount(2);
  await expect(page.getByRole("heading", { name: /^Close to the / })).toBeVisible();
  await expectNoSidewaysScroll();
  expect(pageErrors).toEqual([]);
});

test("the compare picker adds the version that was chosen", async ({ page }) => {
  const { data } = await (await fetch(`${apiURL}/api/devices?category=phones&q=${encodeURIComponent("iPhone 16 Pro Max")}`)).json();
  const versions = data.filter((device) => device.model === "iPhone 16 Pro Max");
  expect(versions.length).toBeGreaterThan(1);
  const wanted = versions[1];

  await page.goto("/compare");
  await page.getByPlaceholder(/^Search a/).fill("iPhone 16 Pro Max");
  await page.locator("form li button", { hasText: `${wanted.ram}, ${wanted.storage}` }).click();
  await page.getByPlaceholder(/^Search a/).fill("iPhone 16 Pro Max");
  await page.locator("form li button", { hasText: `${versions[0].ram}, ${versions[0].storage}` }).click();
  await expect(page).toHaveURL(new RegExp(`devices=${wanted.id}(,|%2C)${versions[0].id}$`));
});

test("ranking by speed says which phones it covers", async ({ page }) => {
  await page.goto("/finder?category=phones&budget=50000&needs=speed");
  await expect(page.getByText(/Speed covers only \d+ phones: those launched in 2023 or later/)).toContainText("left out");
  const results = page.locator("ol > li");
  await expect(results.first()).toContainText("High-end chip:");
  const prices = await results.locator("p", { hasText: /^Rs / }).allInnerTexts();
  expect(prices.length).toBeGreaterThan(0);
  for (const price of prices) expect(Number(price.replace(/[^0-9]/g, ""))).toBeLessThanOrEqual(30000);

  await page.getByText("See the phones it covers").click();
  await expect(page.getByText(/POCO X6 Pro, POCO X7/)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Tablet", exact: true }).click();
  await expect(page.getByRole("button", { name: "Fast for apps and games" })).toHaveCount(0);
});

test("accounts are protected from sign-up to sign-out", async ({ page, browser }, testInfo) => {
  // The API allows 20 account changes in 15 minutes, too few to run this in every browser.
  test.skip(testInfo.project.name !== "chromium-desktop", "Runs once to stay within the account rate limit");
  const email = `account-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;
  const newEmail = `new-${email}`;
  const password = "river-otter-lamp";
  const newPassword = "copper-kite-window";
  const passwordField = (scope = page) => scope.getByLabel("Password", { exact: true });
  const signIn = async (scope, address, secret) => {
    await scope.getByLabel("Email").fill(address);
    await passwordField(scope).fill(secret);
    await scope.getByRole("button", { name: "Login" }).click();
  };

  await page.goto("/register");
  await page.getByLabel("Name").fill("Meera Iyer");
  await page.getByLabel("Email").fill(email);
  await passwordField().fill("Password@123");
  await page.getByLabel("Confirm Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByRole("alert")).toContainText("Passwords do not match");
  await page.getByLabel("Confirm Password", { exact: true }).fill("Password@123");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByRole("alert")).toContainText("too easy to guess");
  await passwordField().fill(password);
  await page.getByLabel("Confirm Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(passwordField()).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Register" }).click();
  if (emailCodes) {
    await expect(page.getByRole("button", { name: /Send a new code in/ })).toBeDisabled();
    await page.getByLabel("Code", { exact: true }).fill(sentCodes.get(email) === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: "Verify email" }).click();
    await expect(page.getByRole("alert")).toContainText("That code isn't right");
    await enterCode(page, email);
  }
  await expect(page).toHaveURL(/\/$/);

  // A second browser is sent to the login page and back to the page it asked for.
  const otherContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const other = await otherContext.newPage();
  await other.goto("/profile");
  await expect(other).toHaveURL(/\/login$/);
  await signIn(other, email, password);
  await expect(other).toHaveURL(/\/profile$/);

  await page.goto("/profile");
  await page.getByRole("button", { name: "Sessions" }).click();
  await expect(page.getByText("Another browser")).toBeVisible();
  await page.getByRole("button", { name: "Sign out everywhere else" }).click();
  await expect(page.getByRole("status")).toContainText("Signed out everywhere else");
  await expect(page.getByText("Another browser")).toHaveCount(0);
  await expect(page.getByText("This browser")).toBeVisible();
  await other.reload();
  await expect(other).toHaveURL(/\/login$/);
  await otherContext.close();

  await page.getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page.getByLabel("Current Password", { exact: true })).toHaveCount(0);
  await page.getByLabel("Email").fill(newEmail);
  await page.getByLabel("Current Password", { exact: true }).fill("not the password");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Current password is incorrect")).toBeVisible();
  await page.getByLabel("Current Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Save Changes" }).click();
  if (emailCodes) await enterCode(page, newEmail);
  await expect(page.getByText(emailCodes ? "Email address verified" : "Profile updated successfully")).toBeVisible();
  await expect(page.getByText("isn't verified yet")).toHaveCount(0);
  await expect(page.getByLabel("Email")).toHaveValue(newEmail);

  await page.getByRole("button", { name: "Password", exact: true }).click();
  await page.getByLabel("Current Password", { exact: true }).fill(password);
  await page.getByLabel("New Password", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirm New Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Change Password" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("status")).toContainText("Password changed");

  await signIn(page, newEmail, password);
  await expect(page.getByRole("alert")).toContainText("Invalid email or password");
  await signIn(page, newEmail, newPassword);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/login$/);
});
