import { expect, test, type Page } from "@playwright/test";

/**
 * P1 topology flows that the P0 spec does not cover: a genus-2 catalog pair,
 * the crosscap column, and the derived finite-space constructions in the
 * abstract tab. Thermal specs are untouched.
 */

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

function unexpected(errors: string[]): string[] {
  return errors.filter((line) => {
    if (/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(line)) return false;
    if (/Failed to load resource: the server responded with a status of 404/.test(line)) return false;
    return true;
  });
}

const hud = (page: Page) => page.getByText(/drag to (rotate|pull)/);

const shapeSelect = (page: Page) =>
  page.getByRole("heading", { name: "Object" }).locator("..").locator("select");

const targetSelect = (page: Page) =>
  page.getByRole("heading", { name: /Isotopy visualization/ }).locator("..").locator("select");

async function invariantCell(page: Page, row: RegExp, column: 1 | 2) {
  const tr = page.getByRole("row", { name: row });
  await tr.scrollIntoViewIfNeeded();
  return tr.getByRole("cell").nth(column);
}

test("genus-2 pretzels are homeomorphic to each other and not to the torus", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/topology");
  await expect(page.getByRole("button", { name: "Geometric Topology" })).toBeVisible();

  await shapeSelect(page).selectOption("double-torus");
  await targetSelect(page).selectOption("genus2-bent");
  await expect(hud(page)).toContainText("Pretzel / double torus");
  await expect(hud(page)).toContainText("genus 2");
  await expect(hud(page)).toContainText("χ = -2");
  await expect(page.getByText("✓ Homeomorphic")).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toBeVisible();
  await expect(await invariantCell(page, /^genus/, 1)).toHaveText("2");
  await expect(await invariantCell(page, /^genus/, 2)).toHaveText("2");
  await expect(await invariantCell(page, /Euler/, 1)).toHaveText("-2");
  await expect(await invariantCell(page, /Euler/, 2)).toHaveText("-2");
  await expect(await invariantCell(page, /crosscap/, 1)).toHaveText("—");
  await expect(await invariantCell(page, /crosscap/, 2)).toHaveText("—");
  await expect(await invariantCell(page, /orientable/, 1)).toHaveText("yes");
  await expect(await invariantCell(page, /orientable/, 2)).toHaveText("yes");
  await expect(await invariantCell(page, /closed manifold/, 1)).toHaveText("yes");
  await expect(await invariantCell(page, /boundary cycles/, 1)).toHaveText("0");
  await expect(await invariantCell(page, /admits orientation/, 1)).toHaveText("yes");

  await targetSelect(page).selectOption("torus");
  await expect(page.getByText("✗ Not homeomorphic")).toBeVisible();
  await expect(page.getByText(/different Euler characteristic \(χ = -2 vs 0\)/)).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toHaveCount(0);
  await expect(await invariantCell(page, /^genus/, 1)).toHaveText("2");
  await expect(await invariantCell(page, /^genus/, 2)).toHaveText("1");
  await expect(hud(page)).toContainText("genus 2");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("abstract topology shows subspace, product, and quotient from the finite engine", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/topology");
  await page.getByRole("button", { name: "Abstract Topology" }).click();
  await expect(page.getByText("Abstract Topology mode")).toBeVisible();
  const derived = page.getByTestId("derived-spaces");
  await expect(derived).toContainText("Subspace on the first point: topology yes");
  await expect(derived).toContainText("Product X×Y: 4 points, topology yes, projection continuous yes");
  await expect(derived).toContainText("Quotient by singletons: homeomorphic to X");

  await page.getByRole("button", { name: "Invalid topology (open outside X)" }).click();
  await expect(page.getByText("Topology of X").locator("..")).toContainText("no");
  await expect(derived).toContainText("need a topology on X");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
