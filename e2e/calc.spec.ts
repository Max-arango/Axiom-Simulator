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

test("/calc loads with examples and no errors or hydration warnings", async ({ page }) => {
  const { errors, hydration } = trackPage(page);
  await page.goto("/calc");

  await expect(page.getByTestId("calc-root")).toBeVisible();
  await expect(page.getByTestId("calc-examples")).toBeVisible();
  await expect(page.getByTestId("calc-example-0")).toBeVisible();
  await expect(page.getByTestId("calc-empty-result")).toBeVisible();
  const chips = page.locator('[data-testid^="calc-example-"]');
  expect(await chips.count()).toBeGreaterThan(0);

  expect(hydration, hydration.join("\n")).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("arithmetic computes with Enter key", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");

  const input = page.getByTestId("calc-input");
  await input.fill("2 + 3 * 4");
  await input.press("Enter");

  await expect(page.getByTestId("calc-result")).toBeVisible();
  await expect(page.getByTestId("calc-answer")).toContainText("14");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("algebra solves quadratic equation and shows steps", async ({ page }) => {
  await page.goto("/calc");
  await calculate(page, "resolver x^2 - 5x + 6 = 0");

  const answer = page.getByTestId("calc-answer");
  await expect(answer).toContainText("3");
  await expect(answer).toContainText("2");
  await expect(answer).toContainText("x");
  await expect(page.getByTestId("calc-steps")).toBeVisible();
});

test("ternary conversion shows T11", async ({ page }) => {
  await page.goto("/calc");
  await calculate(page, "-5 to balanced ternary");
  await expect(page.getByTestId("calc-answer")).toContainText("T11");
});

test("ternary gate lab link loads shared MIN circuit", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "MIN(1, T)");
  await expect(page.getByTestId("calc-answer")).toContainText("T");

  const link = page.getByTestId("calc-lab-link");
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /^\/ternary#s=/);
  await link.click();

  await expect(page).toHaveURL(/\/ternary#s=/);
  await expect(page.getByTestId("ternary-workbench")).toBeVisible();
  await expect(page.getByTestId("ternary-share-notice")).toHaveAttribute("data-status", "ok");
  const canvas = page.getByTestId("ternary-circuit-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas.locator('[aria-label^="MIN("]')).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("qutrit result mentions sqrt 3 and lab link loads the circuit", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "H3|0>");
  await expect(page.getByTestId("calc-answer")).toContainText("√3");

  const link = page.getByTestId("calc-lab-link");
  await expect(link).toHaveAttribute("href", /^\/qutrit#s=/);
  await link.click();

  await expect(page).toHaveURL(/\/qutrit#s=/);
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();
  await expect(page.getByTestId("qutrit-share-notice")).toHaveAttribute("data-status", "ok");
  const steps = page.getByTestId("qutrit-step");
  await expect(steps).toHaveCount(1);
  await expect(steps.first()).toContainText("H3");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("CPU multiline program shows registers table and loads in CPU lab", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "run\nLDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT");

  const table = page.getByTestId("calc-table");
  await expect(table).toBeVisible();
  await expect(table).toContainText("R0");
  await expect(table).toContainText("R1");

  const link = page.getByTestId("calc-lab-link");
  await expect(link).toHaveAttribute("href", /^\/cpu#s=/);
  await link.click();

  await expect(page).toHaveURL(/\/cpu#s=/);
  await expect(page.getByTestId("cpu-source-editor")).toBeVisible();
  await expect(page.getByTestId("cpu-source-editor")).toHaveValue(/LDI R0, 5/);
  await expect(page.getByTestId("cpu-source-editor")).toHaveValue(/ADD R0, R0, R1/);
  const notice = page.getByTestId("cpu-share-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Shared program loaded");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("/cpu invalid share payload shows error notice and does not crash", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/cpu#s=v1b.not-valid-base64!!!");

  await expect(page.getByTestId("cpu-lab-root")).toBeVisible();
  await expect(page.getByTestId("cpu-source-editor")).toBeVisible();
  const notice = page.getByTestId("cpu-share-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText(/unreadable/i);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("/calc share hash loads query and updates location.hash on compute", async ({ page }) => {
  await page.goto("/calc#q=solve%202x%20%2B%203%20%3D%207");
  await expect(page.getByTestId("calc-answer")).toContainText("x = 2");

  await calculate(page, "2 + 2");
  await expect(page.getByTestId("calc-answer")).toContainText("4");
  const hash = await page.evaluate(() => window.location.hash);
  expect(hash.startsWith("#q=")).toBe(true);
  expect(hash).toContain("2");
});

test("history persists across reload and clear empties it", async ({ page }) => {
  await page.goto("/calc");
  await calculate(page, "2 + 2");
  const items = page.getByTestId("calc-history-item");
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("2 + 2");

  await page.reload();
  await expect(page.getByTestId("calc-history-item")).toHaveCount(1);
  await expect(page.getByTestId("calc-history-item").first()).toContainText("2 + 2");

  await page.getByTestId("calc-history-clear").click();
  await expect(page.getByTestId("calc-history-item")).toHaveCount(0);
  await expect(page.getByTestId("calc-history-empty")).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(window.localStorage.getItem("axiom-calc-history") ?? "null")),
  ).toEqual([]);

  await page.goto("/calc");
  await page.reload();
  await expect(page.getByTestId("calc-history-item")).toHaveCount(0);
});

test("division by zero shows error and Spanish locale translates it", async ({ page }) => {
  await page.goto("/calc");
  await calculate(page, "1/0");

  const error = page.getByTestId("calc-error");
  const message = page.getByTestId("calc-error-message");
  await expect(error).toBeVisible();
  await expect(message).toContainText(/Division by zero/i);

  await page.getByTestId("lang-es").click();
  await expect(page.getByTestId("calc-root")).toHaveAttribute("lang", "es");
  await expect(message).toContainText(/División por cero/i);
});

test("mobile 360px has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/calc");
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await calculate(page, "resolver x^2 - 5x + 6 = 0");
  await expect(page.getByTestId("calc-result")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await calculate(page, "run\nLDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT");
  await expect(page.getByTestId("calc-table")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("example chips compute across domains", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  const chips = page.locator('[data-testid^="calc-example-"]');
  const count = await chips.count();
  expect(count).toBeGreaterThanOrEqual(5);

  for (let index = 0; index < count; index += 1) {
    await page.getByTestId(`calc-example-${index}`).click();
    await expect(page.getByTestId("calc-result")).toBeVisible();
    const answer = page.getByTestId("calc-answer");
    if ((await answer.count()) > 0) {
      await expect(answer).not.toBeEmpty();
    } else {
      const pods = page.getByTestId("calc-pods");
      await expect(pods).toBeVisible();
      await expect(
        pods.locator('[data-testid^="calc-pod-"]').filter({ hasText: /\S/ }).first(),
      ).toBeVisible();
    }
    await expect(page.getByTestId("calc-error")).toHaveCount(0);
  }
  expect(errors, errors.join("\n")).toEqual([]);
});
