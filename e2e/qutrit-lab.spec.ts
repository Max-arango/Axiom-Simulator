import { expect, test } from "@playwright/test";

test("qutrit lab loads, presets, tabs, seeded shots and simulator index", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  // Vercel Analytics/Speed Insights scripts only exist on Vercel; off-platform they 404.
  // Track failed responses by URL so those are the only tolerated resource errors.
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

  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Qutrit Lab" })).toBeVisible();
  await expect(page.getByTestId("qutrit-metrics")).toBeVisible();
  await expect(page.getByRole("link", { name: /simulator/i })).toHaveAttribute(
    "href",
    "/simulator",
  );
  await expect(page.getByRole("tab")).toHaveCount(4);

  await page.getByTestId("qutrit-preset-generalized-bell").click();
  await expect(page.getByTestId("qutrit-entropy-trits")).toContainText("1.000");
  await expect(page.getByTestId("qutrit-entropy-bits")).toBeVisible();

  await page.keyboard.press("2");
  await expect(page.getByRole("tab", { name: "Density Matrix" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel")).toContainText("Reduced density operators");

  await page.getByRole("tab", { name: "Gell-Mann" }).click();
  await expect(page.getByTestId("qutrit-gellmann")).toBeVisible();
  await expect(page.getByTestId("qutrit-gellmann-component")).toHaveCount(16);

  await page.getByRole("tab", { name: "Statevector" }).click();
  await page.getByTestId("qutrit-run-shots").click();
  await expect(page.getByTestId("qutrit-shot-results")).toBeVisible();
  const first = await page.locator('[data-testid^="qutrit-shot-count-"]').allTextContents();
  await page.getByTestId("qutrit-run-shots").click();
  const second = await page.locator('[data-testid^="qutrit-shot-count-"]').allTextContents();
  expect(second).toEqual(first);
  expect(first.map(Number).reduce((sum, count) => sum + count, 0)).toBe(1024);

  await page.keyboard.press("r");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(0);

  await page.goto("/simulator");
  await expect(page.locator('a[href="/qutrit"]')).toBeVisible();

  expect(errors, errors.join("\n")).toEqual([]);
});

test("qutrit lab measurement, persistence, initial state and editing features", async ({ page }) => {
  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();

  // Initial state select
  await page.getByTestId("qutrit-initial-2").click();
  await expect(page.getByTestId("qutrit-initial-2")).toHaveClass(/border-vermilion/);

  // Add steps and move
  await page.getByTestId("qutrit-gate-X3").click();
  await page.getByTestId("qutrit-gate-Z3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await page.getByTestId("qutrit-move-down-0").click();

  // Measure
  await page.getByTestId("qutrit-measure-action").click();
  await expect(page.getByText("Outcome:")).toBeVisible();

  // Save to localStorage
  page.on("dialog", (dialog) => dialog.accept("E2E Test Circuit"));
  await page.getByTestId("qutrit-save").click();
  await expect(page.getByTestId("qutrit-load-E2E Test Circuit")).toBeVisible();

  // Export JSON
  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("qutrit-export").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qutrit-circuit.json");

  // Import invalid JSON shows error
  const buffer = Buffer.from("invalid json content");
  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer,
  });
  await expect(page.getByTestId("qutrit-error")).toBeVisible();
});

test("qutrit lab noise controls and research tab sweep and export", async ({ page }) => {
  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();

  // Set channel depolarizing and p=0.2
  await page.getByTestId("qutrit-noise-channel").selectOption("depolarizing");
  await page.getByTestId("qutrit-noise-p").fill("0.2");
  await page.getByTestId("qutrit-gate-H3").click();

  // Switch to Density Matrix tab to check noisy purity < 1
  await page.getByRole("tab", { name: "Density Matrix" }).click();
  const noisyPurityText = await page.getByTestId("qutrit-noisy-purity").textContent();
  expect(noisyPurityText).toBeDefined();
  expect(Number(noisyPurityText)).toBeLessThan(1);

  // Open Research tab
  await page.getByRole("tab", { name: "Research" }).click();
  await expect(page.getByTestId("qutrit-research-chart")).toBeVisible();

  // Run sweep with points 5 -> 5 rows
  await page.getByTestId("qutrit-research-points").fill("5");
  await page.getByTestId("qutrit-research-run").click();
  await expect(page.getByTestId("qutrit-research-row")).toHaveCount(5);

  // Digest visible and identical on rerun with same seed
  const digest1 = await page.getByTestId("qutrit-research-digest").textContent();
  expect(digest1).toBeTruthy();
  await page.getByTestId("qutrit-research-run").click();
  const digest2 = await page.getByTestId("qutrit-research-digest").textContent();
  expect(digest2).toBe(digest1);

  // Export triggers download qutrit-research.json
  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("qutrit-research-export").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qutrit-research.json");
});
