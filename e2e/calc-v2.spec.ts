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
  await expect(page.getByTestId("calc-pod-exact")).toBeVisible();
  await expect(page.getByTestId("calc-pod-exact").locator("annotation")).toHaveText(
    "\\frac{1}{2}",
  );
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

test("solve tan(x) = 1 shows pi/4", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "solve tan(x) = 1");

  await expect(page.getByTestId("calc-pod-exact")).toBeVisible();
  await expect(page.getByTestId("calc-pod-exact").locator("annotation")).toHaveText(
    "x = \\frac{\\pi}{4} + \\pi \\cdot k,\\ k \\in \\mathbb{Z}",
  );
  expect(errors, errors.join("\n")).toEqual([]);
});

test("defined function evaluates, differentiates and plots", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "f(x) = x^2 + 1");
  await expect(page.getByTestId("calc-definition-f")).toBeVisible();

  await calculate(page, "f(3)");
  await expect(page.getByTestId("calc-pod-exact")).toContainText("10");

  await calculate(page, "derivative of f(x)");
  await expect(page.getByTestId("calc-pod-result")).toContainText(/2\*x/);

  await calculate(page, "plot f(x)");
  await expect(page.getByTestId("calc-plot")).toBeVisible();
  await expect(page.getByTestId("calc-plot").locator("svg")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("derivative of x^2 at x=3 shows 6", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "derivative of x^2 at x=3");

  await expect(page.getByTestId("calc-pod-result")).toContainText("derivative at x = 3: 6");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("integrate x^2 from 0 to 1 shows 1/3 or 0.333", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "integrate x^2 from 0 to 1");

  await expect(page.getByTestId("calc-result")).toContainText(/0\.333|1\/3/);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("hyperbola equation shows Hyperbola with exact sqrt(13) foci", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "x^2/9 - y^2/4 = 1");

  await expect(page.getByTestId("calc-result")).toContainText(/Hyperbola/i);
  await expect(page.getByTestId("calc-result")).toContainText(/sqrt\(13\)/);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("distance between (0,0) and (3,4) shows 5", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "distance between (0,0) and (3,4)");

  await expect(page.getByTestId("calc-pod-result")).toContainText("Distance: 5");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("Spanish UI evaluates derivada de x^2 en x=3 as 6", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await page.getByTestId("lang-es").click();
  await expect(page.getByTestId("calc-root")).toHaveAttribute("lang", "es");
  await calculate(page, "derivada de x^2 en x=3");

  await expect(page.getByTestId("calc-pod-result")).toContainText("derivada en x = 3: 6");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("series Taylor, finite sum, infinite sum and convergence tests", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");

  await calculate(page, "series sin(x) to order 7");
  await expect(page.getByTestId("calc-pod-result")).toBeVisible();
  await expect(page.getByTestId("calc-pod-result").locator("annotation")).toHaveText(
    "x -\\frac{x^{3}}{6} + \\frac{x^{5}}{120} -\\frac{x^{7}}{5040}",
  );

  await calculate(page, "sum k^2 from k=1 to 10");
  await expect(page.getByTestId("calc-pod-result")).toContainText("385");

  await calculate(page, "sum 1/n^2 from n=1 to infinity");
  await expect(page.getByTestId("calc-pod-result")).toBeVisible();
  await expect(page.getByTestId("calc-pod-result").locator("annotation")).toHaveText(
    "\\frac{\\pi^2}{6}",
  );

  await calculate(page, "does sum 1/n^2 converge");
  await expect(page.getByTestId("calc-pod-result")).toContainText("converges");

  await calculate(page, "does sum 1/n converge");
  await expect(page.getByTestId("calc-pod-result")).toContainText("diverges");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("natural-language EN and ES derivatives show interpretation", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");

  await calculate(page, "what is the derivative of x^2?");
  await expect(page.getByTestId("calc-result")).toContainText("2*x");
  await expect(page.getByTestId("calc-result")).toContainText("Interpreted as:");
  await expect(page.getByTestId("calc-result")).toContainText("derivative of x^2");

  await page.getByTestId("lang-es").click();
  await calculate(page, "derivada de x al cuadrado");
  await expect(page.getByTestId("calc-result")).toContainText("2*x");
  await expect(page.getByTestId("calc-result")).toContainText("Interpretado como:");
  await expect(page.getByTestId("calc-result")).toContainText("derivada de x^2");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("exact definite integral shows 1/3 with decimal approximation", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "integrate x^2 from 0 to 1");

  await expect(page.getByTestId("calc-pod-result")).toBeVisible();
  await expect(page.getByTestId("calc-pod-result").locator("annotation")).toHaveText(
    "\\frac{1}{3}",
  );
  await expect(
    page.getByTestId("calc-pod-result").locator("p").filter({ hasText: "1/3" }),
  ).toHaveCount(0);
  await expect(page.getByTestId("calc-pod-decimal")).toContainText("0.333");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("Spanish hyperbola uses Spanish connectors and single-language tables", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await page.getByTestId("lang-es").click();
  await calculate(page, "x^2/9 - y^2/4 = 1");

  const result = page.getByTestId("calc-result");
  await expect(result).toContainText("Hipérbola");
  await expect(result).toContainText("focos (-sqrt(13), 0) y (sqrt(13), 0)");
  const resultText = await result.innerText();
  expect(resultText).not.toContain(" and ");

  const table = page.getByTestId("calc-table");
  await expect(table).toContainText("Tipo");
  await expect(table).toContainText("hipérbola");
  const tableText = await table.innerText();
  expect(tableText).not.toContain("Type");
  expect(tableText).not.toContain("hyperbola");
  expect(tableText).not.toContain(" / ");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("tan plot clips the y-range and breaks segments at asymptotes", async ({ page }) => {
  const { errors } = trackPage(page);
  await page.goto("/calc");
  await calculate(page, "plot tan(x)");

  const svg = page.getByTestId("calc-plot").locator("svg");
  await expect(svg).toBeVisible();
  const height = Number(await svg.getAttribute("height"));
  const yLabels = await svg.locator('text[text-anchor="end"]').allTextContents();
  expect(yLabels.length).toBeGreaterThan(0);
  for (const label of yLabels) {
    const value = Number(label);
    expect(Number.isFinite(value)).toBe(true);
    expect(Math.abs(value)).toBeLessThanOrEqual(10);
  }
  const paths = await svg.locator("path").evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("d") ?? ""),
  );
  const d = paths.find((value) => value.includes("M")) ?? "";
  expect((d.match(/\bM/g) ?? []).length).toBeGreaterThan(5);
  const ys = [...d.matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((match) =>
    Number(match[2]),
  );
  expect(ys.length).toBeGreaterThan(10);
  for (const y of ys) {
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(height);
  }
  expect(errors, errors.join("\n")).toEqual([]);
});
