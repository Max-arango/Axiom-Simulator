import { expect, test, type Page } from "@playwright/test";

function trackPage(page: Page) {
  const errors: string[] = [];
  const hydration: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400 && !url.pathname.startsWith("/_vercel/")) {
      errors.push(`response: ${response.status()} ${url.pathname}`);
    }
  });
  page.on("console", (message) => {
    const text = message.text();
    if (/hydrat/i.test(text)) hydration.push(`console: ${text}`);
    if (message.type() !== "error") return;
    if (text.startsWith("Failed to load resource")) return;
    errors.push(`console: ${text}`);
  });
  return { errors, hydration };
}

function overflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function calculate(page: Page, query: string) {
  await page.getByTestId("calc-input").fill(query);
  await page.getByTestId("calc-submit").click();
}

test("trig exact value shows 1/2", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "sin(pi/6)");

  await expect(page.getByTestId("calc-result")).toBeVisible();
  await expect(page.getByTestId("calc-pod-exact")).toContainText("1/2");
  await expect(page.getByTestId("calc-pod-input")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("definition panel defines, evaluates, edits and deletes a function", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await expect(page.getByTestId("calc-definitions")).toBeVisible();

  await calculate(page, "f(x) = x^2 + 1");
  await expect(page.getByTestId("calc-definition-f")).toBeVisible();
  await expect(page.getByTestId("calc-definition-f")).toContainText("f(x) = x^2 + 1");

  await calculate(page, "f(3)");
  await expect(page.getByTestId("calc-pod-exact")).toContainText("10");

  await page.getByTestId("calc-definition-edit-f").click();
  await expect(page.getByTestId("calc-input")).toHaveValue("f(x) = x^2 + 1");

  await page.getByTestId("calc-definition-delete-f").click();
  await expect(page.getByTestId("calc-definition-f")).toHaveCount(0);
  await expect(page.getByTestId("calc-definitions-empty")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("derivative of x^3 sin(x) shows steps", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "derivative of x^3 sin(x)");

  await expect(page.getByTestId("calc-result")).toBeVisible();
  await expect(page.getByTestId("calc-steps")).toBeVisible();
  await expect(page.getByTestId("calc-steps")).toContainText(/Derivative/i);
  await expect(page.getByTestId("calc-pod-result")).toContainText("cos(x)");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("conic equation shows circle and svg plot", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "x^2 + y^2 - 4x + 6y - 3 = 0");

  await expect(page.getByTestId("calc-result")).toContainText(/Circle/i);
  await expect(page.getByTestId("calc-result")).toContainText(/radius 4/i);
  const plot = page.getByTestId("calc-plot");
  await expect(plot).toBeVisible();
  await expect(plot.locator("svg")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("mobile 360px has no horizontal overflow with a plot result", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/calc");
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await calculate(page, "plot sin(x)");
  await expect(page.getByTestId("calc-result")).toBeVisible();
  await expect(page.getByTestId("calc-plot")).toBeVisible();
  await expect(page.getByTestId("calc-plot").locator("svg")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(errors, errors.join("\n")).toEqual([]);
});
