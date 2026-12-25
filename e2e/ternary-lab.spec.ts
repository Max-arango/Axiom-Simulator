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

test("theme toggle switches dark/light, persists, and hydrates without mismatch", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) hydrationErrors.push(message.text());
  });
  await page.goto("/ternary");
  const root = page.getByTestId("ternary-workbench");
  await expect(root).toHaveAttribute("data-ternary-theme", "dark");
  await expect(root).toHaveClass(/\bdark\b/);

  await page.getByTestId("ternary-theme-toggle").click();
  await expect(root).toHaveAttribute("data-ternary-theme", "light");
  await expect(root).not.toHaveClass(/\bdark\b/);
  expect(await page.evaluate(() => localStorage.getItem("axiom-ternary-theme"))).toBe("light");
  const bg = await root.evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(bg).toBe("rgb(250, 249, 245)");
  // Text stays readable: dark ink on the light surface.
  const fg = await root.evaluate((node) => getComputedStyle(node).color);
  expect(fg).toBe("rgb(27, 26, 22)");

  await page.reload();
  await expect(page.getByTestId("ternary-workbench")).toHaveAttribute(
    "data-ternary-theme",
    "light",
  );
  await page.getByTestId("ternary-theme-toggle").click();
  await expect(page.getByTestId("ternary-workbench")).toHaveAttribute(
    "data-ternary-theme",
    "dark",
  );
  expect(await page.evaluate(() => localStorage.getItem("axiom-ternary-theme"))).toBe("dark");
  expect(hydrationErrors).toEqual([]);
  expect(errors).toEqual([]);
});

test("EN/ES toggle translates the workbench and persists in axiom-lang", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await page.goto("/ternary");
  const langToggle = page.getByTestId("ternary-lang-toggle");
  await expect(langToggle).toHaveText("EN");
  await langToggle.click();
  await expect(langToggle).toHaveText("ES");
  expect(await page.evaluate(() => localStorage.getItem("axiom-lang"))).toBe("es");
  await expect(page.getByRole("link", { name: /Simulador/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Circuitos", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Tabla de verdad", exact: true })).toBeVisible();
  await expect(page.getByText("Leyenda rápida de trits")).toBeVisible();
  await expect(page.getByText("Sistema activo")).toBeVisible();

  await page.getByRole("tab", { name: "Circuitos", exact: true }).click();
  await expect(page.getByText("Paleta de compuertas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ejecutar", exact: true })).toBeVisible();
  await expect(page.getByText("Añadir nodos")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("ternary-lang-toggle")).toHaveText("ES");
  await page.getByTestId("ternary-lang-toggle").click();
  await expect(page.getByRole("tab", { name: "Circuits", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("axiom-lang"))).toBe("en");
  expect(errors).toEqual([]);
});

test("gate palette chips drag and drop onto the circuit canvas, click-to-add still works", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await page.goto("/ternary");
  await page.getByRole("tab", { name: "Circuits", exact: true }).click();
  const canvas = page.getByTestId("ternary-circuit-canvas");
  await expect(canvas).toBeVisible();
  const cards = canvas.locator('[data-slot="card"]');
  const before = await cards.count();
  expect(before).toBe(6);

  const chip = page.getByRole("button", { name: "OR", exact: true });
  await expect(chip).toHaveAttribute("draggable", "true");
  // The sticky header can leave the palette above the viewport after selecting
  // the tab; a native HTML5 drag only starts from a visible source element.
  // Scroll so both the palette and the top of the canvas are on screen: a drop
  // at the canvas centre would scroll the source chip out of view mid-drag.
  await page.getByText("Gate Palette", { exact: true }).evaluate((node) =>
    node.scrollIntoView({ block: "start", behavior: "instant" }),
  );
  await expect(chip).toBeInViewport();
  await expect(page.getByTestId("ternary-drop-hint")).toBeInViewport();
  const chipBox = await chip.boundingBox();
  const canvasBox = await canvas.boundingBox();
  if (!chipBox || !canvasBox) throw new Error("chip or canvas has no bounding box");
  await page.mouse.move(chipBox.x + chipBox.width / 2, chipBox.y + chipBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(chipBox.x + chipBox.width / 2 + 12, chipBox.y + chipBox.height / 2 + 8, { steps: 4 });
  await page.mouse.move(canvasBox.x + 200, canvasBox.y + 24, { steps: 12 });
  await expect(canvas).toHaveAttribute("data-drag-over", "true");
  await page.mouse.up();
  await expect(cards).toHaveCount(before + 1);
  await expect(canvas.getByText("OR(n7)")).toBeVisible();
  await expect(page.getByTestId("ternary-drop-hint")).toContainText("OR added to the circuit");
  await expect(canvas).toHaveAttribute("data-drag-over", "false");

  // Click-to-select + "+ Gate" path remains intact.
  await page.getByRole("button", { name: "NOT", exact: true }).click();
  await expect(page.getByRole("button", { name: "NOT", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "+ Gate", exact: true }).click();
  await expect(cards).toHaveCount(before + 2);
  await expect(canvas.getByText("NOT(n8)")).toBeVisible();

  // Keyboard: focus a chip and activate with Enter selects it.
  const compare = page.getByRole("button", { name: "COMPARE", exact: true });
  await compare.focus();
  await page.keyboard.press("Enter");
  await expect(compare).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("360x640 mobile: no horizontal overflow and touch targets are at least 40px", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/ternary");
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);

  const checkTargets = async (selector: string) => {
    const items = page.locator(selector);
    const count = await items.count();
    for (let i = 0; i < count; i++) {
      const item = items.nth(i);
      if (!(await item.isVisible())) continue;
      const box = await item.boundingBox();
      if (!box) continue;
      expect(box.height, `${selector} #${i} height`).toBeGreaterThanOrEqual(40);
    }
  };

  await checkTargets('[data-testid="ternary-workbench"] header a, [data-testid="ternary-workbench"] header button');
  await checkTargets('[role="tab"]');

  for (const name of MODULES.map((module) => module.name)) {
    await page.getByRole("tab", { name, exact: true }).click();
    expect(await overflow(), `overflow in ${name}`).toBeLessThanOrEqual(0);
    await checkTargets('[role="tabpanel"] button, [role="tabpanel"] [data-slot="select-trigger"]');
  }
  expect(errors).toEqual([]);
});

test("circuit schematic wires, inspector rewiring, delete, and mobile overflow", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (text.includes("/_vercel") || text.startsWith("Failed to load resource")) return;
    errors.push(`console: ${text}`);
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400 && !url.pathname.startsWith("/_vercel/")) {
      errors.push(`response: ${response.status()} ${url.pathname}`);
    }
  });

  await page.goto("/ternary");
  await page.getByRole("tab", { name: "Circuits", exact: true }).click();
  const canvas = page.getByTestId("ternary-circuit-canvas");
  await expect(canvas).toBeVisible();

  const headers = canvas.locator('[data-testid="ternary-column-header"]');
  await expect(headers).toHaveText(["IN", "t1", "OUT"]);
  const wires = canvas.getByTestId("ternary-circuit-wires");
  await expect(wires).toBeVisible();
  expect(await wires.locator("path").count()).toBeGreaterThanOrEqual(6);
  await expect(canvas.getByTestId("ternary-input-trit-n1")).toBeVisible();
  await expect(canvas.getByTestId("ternary-input-trit-n2")).toBeVisible();

  const sumTile = canvas.getByTestId("ternary-node-n3");
  await sumTile.click();
  const inspector = page.getByTestId("ternary-circuit-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector).toContainText("SUM");
  const before = await wires.innerHTML();
  await inspector.getByTestId("ternary-port-select-n3-0").click();
  await page.getByRole("option", { name: /B · n2/ }).click();
  await expect(inspector.getByTestId("ternary-port-select-n3-0")).toContainText(
    "B · n2",
  );
  const after = await wires.innerHTML();
  expect(after).not.toBe(before);

  await sumTile.hover();
  await sumTile.getByRole("button", { name: "Delete" }).click();
  await expect(canvas.getByText("SUM(n3)")).toHaveCount(0);
  await expect(canvas.locator('[data-slot="card"]')).toHaveCount(5);

  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/ternary");
  await page.getByRole("tab", { name: "Circuits", exact: true }).click();
  await expect(page.getByTestId("ternary-circuit-canvas")).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors, errors.join("\n")).toEqual([]);
});
