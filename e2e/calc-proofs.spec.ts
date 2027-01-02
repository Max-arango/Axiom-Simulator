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

test("proves polynomial identity and renders ordered steps", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove (x+1)^2 = x^2+2x+1");

  await expect(page.getByTestId("calc-proof")).toBeVisible();
  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "proved");
  const items = page.getByTestId("calc-steps").locator("ol > li");
  expect(await items.count()).toBeGreaterThanOrEqual(2);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("refutes false polynomial identity with counterexample x = 1", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove (x+1)^2 = x^2+1");

  const verdict = page.getByTestId("calc-proof-verdict");
  await expect(verdict).toHaveAttribute("data-verdict", "false");
  const counterexample = page.getByTestId("calc-proof-counterexample");
  await expect(counterexample).toBeVisible();
  await expect(counterexample).toContainText("x = 1");

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("Spanish proof shows Demostrado badge", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await page.getByTestId("lang-es").click();
  await expect(page.getByTestId("calc-root")).toHaveAttribute("lang", "es");
  await calculate(page, "demuestra que (a+b)(a-b) = a^2-b^2");

  await expect(page.getByTestId("calc-proof-verdict")).toHaveText("Demostrado");

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("proves sum induction with base case step", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove sum k from 1 to n = n(n+1)/2");

  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "proved");
  await expect(page.getByTestId("calc-steps")).toContainText(/base case|caso base/i);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("proves ternary De Morgan with case table and lab link", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove NEG(MIN(a,b)) = MAX(NEG(a), NEG(b))");

  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "proved");
  const table = page.getByTestId("calc-table");
  await expect(table).toBeVisible();
  expect(await table.locator("tbody tr").count()).toBeGreaterThan(0);
  const link = page.getByTestId("calc-lab-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /^\/ternary/);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("qutrit proves X3^3 = I and refutes Z3 X3 = X3 Z3", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");

  await calculate(page, "prove X3^3 = I");
  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "proved");

  await calculate(page, "prove Z3 X3 = X3 Z3");
  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "false");

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("proves T9 range", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove t9 range is -9841 to 9841");

  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "proved");

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("Proofs example group is visible and false identity chip yields false", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");

  const group = page.getByTestId("calc-examples-proof");
  await expect(group).toBeVisible();
  await expect(group).toContainText("Proofs");
  await group
    .locator('button[data-domain="proof"][title="prove (x+1)^2 = x^2+1"]')
    .click();
  await expect(page.getByTestId("calc-proof-verdict")).toHaveAttribute("data-verdict", "false");

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("unknown proof statement shows error without proved badge", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "prove hello world");

  await expect(page.getByTestId("calc-error")).toBeVisible();
  await expect(
    page.locator('[data-testid="calc-proof-verdict"][data-verdict="proved"]'),
  ).toHaveCount(0);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("mobile 360px proof table has no horizontal overflow", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/calc");
  await calculate(page, "prove NEG(MIN(a,b)) = MAX(NEG(a), NEG(b))");

  await expect(page.getByTestId("calc-table")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});
