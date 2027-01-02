import { expect, test, type Page } from "@playwright/test";

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

/** Ignore noise that is not an application failure (missing favicon, analytics). */
function unexpected(errors: string[]): string[] {
  return errors.filter((line) => {
    if (/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(line)) return false;
    if (/Failed to load resource: the server responded with a status of 404/.test(line)) return false;
    return true;
  });
}

test("landing Thermal Lab section and the changelog render cleanly", async ({ page }) => {
  const errors = trackErrors(page);

  await page.goto("/");
  await expect(page).toHaveTitle(/AXIOM/);
  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);

  const thermal = page.getByTestId("thermal-highlight");
  await thermal.scrollIntoViewIfNeeded();
  await expect(thermal.getByRole("heading", { level: 2 })).toContainText(/heat/i);
  await expect(thermal.getByRole("heading", { level: 3, name: "AST temperature fields" })).toBeVisible();
  await expect(thermal.getByRole("heading", { level: 3, name: "Marching-squares isotherms" })).toBeVisible();
  await expect(thermal.getByRole("heading", { level: 3, name: "Play, Pause, and Step" })).toBeVisible();
  for (const material of ["Copper", "Aluminum", "Water", "Air", "Glass"]) {
    await expect(thermal.getByText(material, { exact: true })).toBeVisible();
  }

  const cta = page.getByTestId("thermal-lab-cta");
  await expect(cta).toHaveAttribute("href", "/simulator/thermal");
  await expect(page.getByTestId("nav-changelog")).toHaveAttribute("href", "/changelog");
  await expect(page.getByTestId("footer-changelog")).toHaveAttribute("href", "/changelog");

  await thermal.getByTestId("lang-es").click();
  await expect(thermal.getByRole("heading", { level: 2 })).toContainText(/calor/i);
  await expect(thermal.getByRole("heading", { level: 3, name: "Conducción de calor en 2D" })).toBeVisible();
  await thermal.getByTestId("lang-en").click();
  await expect(thermal.getByRole("heading", { level: 3, name: "2D heat conduction" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByTestId("nav-changelog-mobile")).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.setViewportSize({ width: 1280, height: 800 });

  await cta.click();
  await expect(page).toHaveURL(/\/simulator\/thermal$/);
  await expect(page.getByRole("button", { name: "Thermal Lab" })).toBeVisible();

  await page.goto("/");
  await page.getByTestId("nav-changelog").click();
  await expect(page).toHaveURL(/\/changelog$/);
  await expect(page.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();

  const releases = page.getByTestId("changelog-release");
  await expect(releases).toHaveCount(47);
  await expect(releases.first()).toHaveAttribute("data-commit", "7f0d463");
  await expect(page.locator("[data-commit='2c81f31']")).toBeVisible();
  await expect(page.locator("[data-commit='9a1e95f']")).toBeVisible();
  await expect(page.locator("[data-commit='cd592aa']")).toBeVisible();
  await expect(page.locator("[data-commit='b2c213b']")).toBeVisible();
  await expect(page.locator("[data-commit='f8304dd']")).toBeVisible();
  await expect(page.locator("[data-commit='cdb7cb0']")).toBeVisible();
  await expect(page.locator("[data-commit='dfa2613']")).toBeVisible();
  await expect(page.locator("[data-commit='2d0eea9']")).toBeVisible();
  await expect(page.locator("[data-commit='62dd6fe']")).toBeVisible();
  await expect(page.getByText("Added", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Fixed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Verified", { exact: true }).first()).toBeVisible();

  await page.getByTestId("changelog-filter-fixed").click();
  await expect(page.getByTestId("changelog-item").first()).toHaveAttribute("data-category", "fixed");
  const categories = await page.getByTestId("changelog-item").evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute("data-category")),
  );
  expect(categories.length).toBeGreaterThan(0);
  expect(categories.every((category) => category === "fixed")).toBe(true);

  await page.getByTestId("changelog-filter-all").click();
  await page.getByTestId("changelog-search").fill("Klein");
  await expect(page.getByTestId("changelog-release")).toHaveCount(1);
  await expect(page.getByText("Topology P1", { exact: true })).toBeVisible();

  await page.getByTestId("changelog-search").fill("not-a-real-milestone-xyz");
  await expect(page.getByTestId("changelog-empty")).toBeVisible();
  await page.getByTestId("changelog-search").fill("");

  await page.getByTestId("lang-es").click();
  await expect(page.getByRole("heading", { level: 1, name: "Registro de cambios" })).toBeVisible();
  await expect(page.getByText("Añadido", { exact: true }).first()).toBeVisible();

  await page.goto("/simulator/docs");
  const docsLink = page.getByTestId("docs-changelog");
  await expect(docsLink).toBeVisible();
  await docsLink.click();
  await expect(page).toHaveURL(/\/changelog$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
