const { test, expect } = require("@playwright/test");

const apiURL = process.env.SPECMINE_E2E_API_URL || "http://127.0.0.1:18000";
const apiOrigin = new URL(apiURL).origin;

test.beforeAll(async () => {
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
  await page.getByLabel("Name").fill("SpecMine Browser Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("SpecMineBrowserTest2026!");
  await page.getByRole("button", { name: "Register" }).click();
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
