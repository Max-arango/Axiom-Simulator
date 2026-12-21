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

test("virtual cpu lab P1: theme toggle, shortcuts help, language toggle and mobile layout", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

  await page.goto("/cpu");
  const root = page.getByTestId("cpu-lab-root");
  await expect(root).toBeVisible();

  // Theme toggle persists in localStorage under axiom-cpu-theme.
  const initialTheme = await root.getAttribute("data-cpu-theme");
  await page.getByTestId("cpu-theme-toggle").click();
  const toggledTheme = initialTheme === "dark" ? "light" : "dark";
  await expect(root).toHaveAttribute("data-cpu-theme", toggledTheme);
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-cpu-theme"))).toBe(toggledTheme);
  await page.reload();
  await expect(page.getByTestId("cpu-lab-root")).toHaveAttribute("data-cpu-theme", toggledTheme);
  await page.getByTestId("cpu-theme-toggle").click();
  await expect(page.getByTestId("cpu-lab-root")).toHaveAttribute("data-cpu-theme", initialTheme ?? "light");

  // Shortcuts help via visible ? button and the ? key.
  await page.getByTestId("cpu-shortcuts-btn").click();
  await expect(page.getByTestId("cpu-shortcuts-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("cpu-shortcuts-dialog")).toHaveCount(0);
  await page.getByTestId("cpu-metrics").click();
  await page.keyboard.press("?");
  await expect(page.getByTestId("cpu-shortcuts-dialog")).toBeVisible();
  await page.keyboard.press("?");
  await expect(page.getByTestId("cpu-shortcuts-dialog")).toHaveCount(0);

  // Keyboard execution: S steps, R resets; ignored while typing in the editor.
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  await page.keyboard.press("s");
  await expect(page.getByTestId("cpu-cycle-count")).toHaveText("1");
  await page.keyboard.press("r");
  await expect(page.getByTestId("cpu-cycle-count")).toHaveText("0");
  await page.getByTestId("cpu-source-editor").click();
  await page.keyboard.press("s");
  await expect(page.getByTestId("cpu-cycle-count")).toHaveText("0");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByTestId("cpu-status-badge")).toContainText("READY");

  // Language toggle synced with axiom-lang; default stays English.
  await expect(page.getByTestId("cpu-step-btn")).toContainText("Step");
  await page.getByTestId("cpu-lang-toggle").click();
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-lang"))).toBe("es");
  await expect(page.getByTestId("cpu-step-btn")).toContainText("Paso");
  await expect(page.getByTestId("cpu-status-badge")).toContainText("LISTO");
  await page.reload();
  await expect(page.getByTestId("cpu-step-btn")).toContainText("Paso");
  await page.getByTestId("cpu-lang-toggle").click();
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-lang"))).toBe("en");
  await expect(page.getByTestId("cpu-step-btn")).toContainText("Step");

  // Mobile: no horizontal overflow at 360px, controls at least 40px tall, no dangling separators.
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/cpu");
  await expect(page.getByTestId("cpu-metrics")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  for (const id of ["cpu-theme-toggle", "cpu-lang-toggle", "cpu-shortcuts-btn", "cpu-step-btn", "cpu-run-btn", "cpu-play-btn", "cpu-reset-btn", "cpu-assemble-btn", "cpu-save", "cpu-preset-fibonacci"]) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box, id).not.toBeNull();
    expect(box!.height, id).toBeGreaterThanOrEqual(40);
  }
  const visibleSeparators = page.getByTestId("cpu-metrics").getByText("|", { exact: true }).filter({ visible: true });
  await expect(visibleSeparators).toHaveCount(0);

  expect(errors, errors.join("\n")).toEqual([]);
});
