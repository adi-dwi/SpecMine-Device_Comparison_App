const { test, expect } = require("@playwright/test");

const apiURL = process.env.SPECMINE_E2E_API_URL || "http://127.0.0.1:18000";
const apiOrigin = new URL(apiURL).origin;

test.beforeAll(async () => {
  const response = await fetch(`${apiURL}/api/health`);
  if (!response.ok) throw new Error(`Local SpecMine API health check returned ${response.status}`);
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
  page.on("requestfailed", (requestEvent) => {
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

  const sessionCookie = (await page.context().cookies()).find((cookie) => cookie.name === "auth_session");
  expect(sessionCookie?.httpOnly).toBeTruthy();
  const currentUserResponsePromise = page.waitForResponse((response) =>
    response.url() === `${apiURL}/api/auth/me` && response.status() === 200
  );
  await page.reload();
  expect((await currentUserResponsePromise).ok()).toBeTruthy();

  const searchValue = String(first.model).split(" ").at(-1);
  await page.goto(`/devices?search=${encodeURIComponent(searchValue)}&availability=available&sort=price_asc`);
  await expect(page.getByText(`Search results for "${searchValue}"`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`search=${encodeURIComponent(searchValue)}.*availability=available`));
  const accessibleControlIssues = await page.locator("input, select, textarea").evaluateAll((controls) =>
    controls.filter((control) => !control.labels?.length && !control.getAttribute("aria-label") && !control.getAttribute("aria-labelledby"))
      .map((control) => `${control.tagName.toLowerCase()}#${control.id || "(no id)"}`)
  );
  expect(accessibleControlIssues).toEqual([]);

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

  await page.goto(`/compare?devices=${encodeURIComponent(`${first.id},${second.id}`)}`);
  await expect(page.getByRole("heading", { name: "Comparison Results" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share link" })).toBeEnabled();
  await page.getByRole("button", { name: "Save comparison" }).click();
  await expect(page.getByText("Saved to your library.")).toBeVisible();
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByText(/Comparison link copied\.|devices=/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`devices=${encodeURIComponent(`${first.id},${second.id}`)}`));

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
