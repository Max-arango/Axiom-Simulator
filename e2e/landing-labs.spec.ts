import { expect, test, type Page } from "@playwright/test";

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });
  return errors;
}

function unexpected(errors: string[]) {
  return errors.filter(
    (err) =>
      !/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(err) &&
      !/Failed to load resource: the server responded with a status of 404/.test(err)
  );
}

test("landing labs section renders specialized labs, switches language, keeps About", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await page.evaluate(() => window.localStorage.removeItem("axiom-lang"));
  await page.reload();

  const labs = page.getByTestId("labs-section");
  await labs.scrollIntoViewIfNeeded();
  await expect(labs).toBeVisible();

  await expect(page.locator("section#labs")).toHaveCount(1);
  await expect(labs.getByRole("heading", { level: 2 })).toContainText(/Interactive Labs/i);

  for (const [id, href] of [
    ["ternary", "/ternary"],
    ["qutrit", "/qutrit"],
    ["cpu", "/cpu"],
  ]) {
    const card = labs.getByTestId("lab-card-" + id);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("href", href);
  }

  await labs.getByTestId("lang-es").click();
  await expect(labs.getByRole("heading", { level: 2 })).toContainText(/Laboratorios/i);
  await expect(page.locator("#quienes-somos")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);

  expect(unexpected(errors)).toEqual([]);
});

test("clicking lab-card-ternary navigates to /ternary and page title matches /Ternary Lab/", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  const labs = page.getByTestId("labs-section");
  await labs.scrollIntoViewIfNeeded();

  const card = labs.getByTestId("lab-card-ternary");
  await expect(card).toBeVisible();
  await card.click();

  await expect(page).toHaveURL(/\/ternary/);
  await expect(page).toHaveTitle(/Ternary Lab/i);

  expect(unexpected(errors)).toEqual([]);
});
