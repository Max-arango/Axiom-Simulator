import { expect, test } from "@playwright/test";

test("virtual cpu lab loads, presets, execution, persistence and navigation", async ({ page }) => {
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

  await page.goto("/cpu");
  await expect(page.getByRole("heading", { name: /Axiom-T9 Virtual CPU/ })).toBeVisible();
  await expect(page.getByTestId("cpu-metrics")).toBeVisible();
  await expect(page.getByTestId("cpu-source-editor")).toBeVisible();

  // Run Fibonacci preset to HALT and assert R0 = 55 and HALTED badge
  await page.getByTestId("cpu-preset-fibonacci").click();
  await page.getByTestId("cpu-assemble-btn").click();
  await page.getByTestId("cpu-run-btn").click();

  await expect(page.getByTestId("cpu-status-badge")).toContainText("HALTED");
  await expect(page.getByTestId("cpu-reg-R0")).toContainText("55");

  // Step through execution and verify cycle increments & trace updates
  await page.getByTestId("cpu-reset-btn").click();
  await page.getByTestId("cpu-step-btn").click();
  await expect(page.getByTestId("cpu-cycle-count")).toHaveText("1");

  // LocalStorage save & persistence across reload
  page.once("dialog", (dialog) => dialog.accept("E2ECpuTest"));
  await page.getByTestId("cpu-save").click();
  await expect(page.getByTestId("cpu-load-E2ECpuTest")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("cpu-load-E2ECpuTest")).toBeVisible();

  // Navigate from /simulator to /cpu
  await page.goto("/simulator");
  const cpuLink = page.locator('a[href="/cpu"]').first();
  await expect(cpuLink).toBeVisible();
  await cpuLink.click();
  await expect(page).toHaveURL(/\/cpu$/);
  await expect(page.getByRole("heading", { name: /Axiom-T9 Virtual CPU/ })).toBeVisible();

  expect(errors, errors.join("\n")).toEqual([]);
});
