import { expect, test, type Page } from "@playwright/test";

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400 && !url.pathname.startsWith("/_vercel/")) {
      errors.push(`response: ${response.status()} ${url.pathname}`);
    }
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (message.text().startsWith("Failed to load resource")) return;
    errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test("qutrit lab share URL roundtrip and invalid fragment", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = trackErrors(page);

  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();

  // Make a circuit change (add X3 gate)
  await page.getByTestId("qutrit-gate-X3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);

  // Click Share URL
  await page.getByTestId("qutrit-share").click();

  // Get share URL from clipboard or fallback input
  let shareUrl = "";
  try {
    shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  } catch {
    // fallback
  }
  if (!shareUrl) {
    const fallbackInput = page.getByTestId("qutrit-share-url");
    if (await fallbackInput.isVisible()) {
      shareUrl = await fallbackInput.inputValue();
    }
  }
  expect(shareUrl).toContain("#s=v1b.");

  // Open in a new page
  const newPage = await context.newPage();
  const newPageErrors = trackErrors(newPage);
  await newPage.goto(shareUrl);
  await expect(newPage.getByTestId("qutrit-workbench")).toBeVisible();
  await expect(newPage.getByTestId("qutrit-step")).toHaveCount(1);
  await expect(newPage.getByTestId("qutrit-share-notice")).toBeVisible();
  await expect(newPage.getByTestId("qutrit-share-notice")).toContainText("Shared circuit loaded");
  expect(newPageErrors, newPageErrors.join("\n")).toEqual([]);

  // Test invalid #s=v1b.@@@
  const invalidPage = await context.newPage();
  const invalidErrors = trackErrors(invalidPage);
  await invalidPage.goto("/qutrit#s=v1b.@@@");
  await expect(invalidPage.getByTestId("qutrit-workbench")).toBeVisible();
  await expect(invalidPage.getByTestId("qutrit-share-notice")).toBeVisible();
  await expect(invalidPage.getByTestId("qutrit-share-notice")).toHaveAttribute("data-status", "error");
  expect(invalidErrors, invalidErrors.join("\n")).toEqual([]);

  expect(errors, errors.join("\n")).toEqual([]);
});

test("ternary lab share URL roundtrip and invalid fragment", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = trackErrors(page);

  await page.goto("/ternary");
  await expect(page.getByTestId("ternary-workbench")).toBeVisible();

  // Circuits tab is default or select it
  await page.getByRole("tab", { name: "Circuits", exact: true }).click();
  await expect(page.getByTestId("ternary-share")).toBeVisible();

  // Click Share URL
  await page.getByTestId("ternary-share").click();

  let shareUrl = "";
  try {
    shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  } catch {
    // fallback
  }
  if (!shareUrl) {
    const fallbackInput = page.getByTestId("ternary-share-url");
    if (await fallbackInput.isVisible()) {
      shareUrl = await fallbackInput.inputValue();
    }
  }
  expect(shareUrl).toContain("#s=v1b.");

  // Open in a new page
  const newPage = await context.newPage();
  const newPageErrors = trackErrors(newPage);
  await newPage.goto(shareUrl);
  await expect(newPage.getByTestId("ternary-workbench")).toBeVisible();
  await expect(newPage.getByTestId("ternary-share-notice")).toBeVisible();
  await expect(newPage.getByTestId("ternary-share-notice")).toContainText("Shared circuit loaded");
  expect(newPageErrors, newPageErrors.join("\n")).toEqual([]);

  // Test invalid #s=v1b.@@@
  const invalidPage = await context.newPage();
  const invalidErrors = trackErrors(invalidPage);
  await invalidPage.goto("/ternary#s=v1b.@@@");
  await expect(invalidPage.getByTestId("ternary-workbench")).toBeVisible();
  await expect(invalidPage.getByTestId("ternary-share-notice")).toBeVisible();
  await expect(invalidPage.getByTestId("ternary-share-notice")).toHaveAttribute("data-status", "error");
  expect(invalidErrors, invalidErrors.join("\n")).toEqual([]);

  expect(errors, errors.join("\n")).toEqual([]);
});
