import { expect, test, type Page } from "@playwright/test";

function overflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("simulator home shows the Axiom Calculator card with tags and links to /calc", async ({ page }) => {
  await page.goto("/simulator");
  await expect(page.getByTestId("sim-quick-calc")).toBeVisible();

  const card = page.locator('a[href="/calc"]').filter({ hasText: "Axiom Calculator" });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/arithmetic/i);
  await expect(card).toContainText(/algebra/i);
  await expect(card).toContainText(/proofs/i);
  await expect(card).toContainText(/ternary/i);
  await expect(card).toContainText(/qutrits/i);
  await expect(card).toContainText(/T9/);

  await card.click();
  await expect(page).toHaveURL(/\/calc$/);
  await expect(page.getByTestId("calc-root")).toBeVisible();
});

test("quick calculation encodes the query and computes on /calc", async ({ page }) => {
  await page.goto("/simulator");
  await page.getByLabel("Quick calculation").fill("  2 + 3 * 4  ");
  await page.getByRole("button", { name: "Calculate" }).click();

  await expect(page).toHaveURL(/\/calc#q=2%20%2B%203%20\*%204$/);
  await expect(page.getByTestId("calc-answer")).toContainText("14");
});

test("workspace header nav also links to /calc", async ({ page }) => {
  await page.goto("/simulator/calculator");
  await expect(page.getByRole("button", { name: "Calculator" })).toBeVisible();

  const link = page.getByRole("link", { name: /Axiom Calculator/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/calc");
  await link.click();
  await expect(page).toHaveURL(/\/calc$/);
});

test("Spanish and 360px quick calc stay readable without overflow", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("axiom-lang", "es");
    } catch {
      // storage blocked: test still checks the layout
    }
  });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/simulator");

  await expect(page.getByLabel("Cálculo rápido")).toBeVisible();
  const card = page.locator('a[href="/calc"]').filter({ hasText: "Calculadora Axiom" });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/demostraciones/i);
  await expect(card).toContainText(/ternario/i);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
