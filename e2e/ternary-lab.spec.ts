import { expect, test, type Page } from "@playwright/test";

const MODULES = [
  { id: "circuits", name: "Circuits" },
  { id: "sequential", name: "Sequential" },
  { id: "waveform", name: "Waveform" },
  { id: "gates", name: "Gates" },
  { id: "truth-table", name: "Truth Table" },
  { id: "converter", name: "Converter" },
  { id: "tryte", name: "Tryte" },
  { id: "arithmetic", name: "Arithmetic" },
  { id: "multi-trit", name: "Multi-Trit" },
  { id: "research", name: "Research" },
] as const;

/** Collect uncaught runtime errors so a test can fail if the page throws. */
function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

test("ternary lab loads without page errors and renders the workbench shell", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await page.goto("/ternary");

  await expect(page.getByTestId("ternary-workbench")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ternary Lab" })).toBeVisible();
  await expect(page.getByTestId("ternary-metrics")).toBeVisible();

  const simulator = page.getByRole("link", { name: "Simulator" });
  await expect(simulator).toHaveAttribute("href", "/simulator");

  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(MODULES.length);
  await expect(tabs).toHaveText(MODULES.map((module) => module.name));

  expect(errors, errors.join("\n")).toEqual([]);
});

test("all ten module tabs select and drive the active panel", async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto("/ternary");

  for (const entry of MODULES) {
    const tab = page.getByRole("tab", { name: entry.name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("metric-active-module")).toHaveText(
      entry.name,
    );
    await expect(page.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      `ternary-tab-${entry.id}`,
    );
  }

  expect(errors, errors.join("\n")).toEqual([]);
});

test("system switch updates metrics and the trit legend", async ({ page }) => {
  await page.goto("/ternary");

  await page.getByRole("button", { name: "Unbalanced", exact: true }).click();
  await expect(page.getByTestId("metric-active-system")).toHaveText(
    "Unbalanced",
  );
  await expect(page.getByTestId("metric-trit-alphabet")).toHaveText("0 · 1 · 2");
  await expect(page.getByTestId("trit-legend")).toHaveAttribute(
    "data-system",
    "unbalanced",
  );

  await page.getByRole("button", { name: "Balanced", exact: true }).click();
  await expect(page.getByTestId("metric-active-system")).toHaveText("Balanced");
  await expect(page.getByTestId("metric-trit-alphabet")).toHaveText(
    "-1 · 0 · +1",
  );
  await expect(page.getByTestId("trit-legend")).toHaveAttribute(
    "data-system",
    "balanced",
  );
});

test("sequential workbench steps, runs four cycles, and resets", async ({
  page,
}) => {
  await page.goto("/ternary");
  await page.getByRole("tab", { name: "Sequential", exact: true }).click();

  const cycle = page.getByTestId("seq-cycle");
  const traceRows = page.locator('[data-testid^="seq-trace-cycle-"]');
  await expect(cycle).toHaveText("Cycle 0");
  await expect(traceRows).toHaveCount(0);

  await page.getByTestId("seq-step").click();
  await expect(cycle).toHaveText("Cycle 1");
  await expect(traceRows).toHaveCount(1);

  await page.getByTestId("seq-run").click();
  await expect(cycle).toHaveText("Cycle 5");
  await expect(traceRows).toHaveCount(5);

  await page.getByTestId("seq-reset").click();
  await expect(cycle).toHaveText("Cycle 0");
  await expect(traceRows).toHaveCount(0);
});

test("research experiment produces a stable digest and verifies reproducibly", async ({
  page,
}) => {
  await page.goto("/ternary");
  await page.getByRole("tab", { name: "Research", exact: true }).click();

  const digest = page.getByTestId("research-digest");
  await page.getByTestId("research-run").click();
  await expect(digest).toHaveText(/^[0-9a-f]{8}$/);
  const digestBefore = (await digest.textContent()) ?? "";
  expect(digestBefore).toMatch(/^[0-9a-f]{8}$/);

  await page.getByTestId("research-verify").click();
  await expect(page.getByTestId("research-reproducibility")).toHaveText(
    "Reproducible",
  );
  await expect(page.getByTestId("research-digest-match")).toContainText(
    "digestMatch true",
  );
  await expect(digest).toHaveText(digestBefore);
});

test("keyboard shortcuts toggle help, select a module, and switch the system", async ({
  page,
}) => {
  await page.goto("/ternary");

  await page.keyboard.press("Shift+Slash");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("shortcuts-panel")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.keyboard.press("3");
  await expect(
    page.getByRole("tab", { name: "Waveform", exact: true }),
  ).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("b");
  await expect(page.getByTestId("metric-active-system")).toHaveText(
    "Unbalanced",
  );
});

test("simulator home exposes the Ternary Lab external entry", async ({
  page,
}) => {
  await page.goto("/simulator");

  const ternaryEntry = page
    .locator('a[href="/ternary"]')
    .filter({ hasText: "Ternary Lab" })
    .filter({ hasText: "Balanced ternary logic" });
  await expect(ternaryEntry).toHaveCount(1);
  await expect(ternaryEntry).toBeVisible();
  await expect(ternaryEntry).toHaveAttribute("href", "/ternary");

  await ternaryEntry.click();
  await expect(page).toHaveURL(/\/ternary$/);
  await expect(page.getByRole("heading", { name: "Ternary Lab" })).toBeVisible();
});
