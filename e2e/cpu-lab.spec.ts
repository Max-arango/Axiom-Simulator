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

test("virtual cpu lab P0: virtualized RAM keeps the DOM small and supports jumps, scrolling and the Non-zero filter", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push("pageerror: " + error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (message.text().startsWith("Failed to load resource")) return;
    errors.push("console: " + message.text());
  });

  await page.goto("/cpu");
  await expect(page.getByTestId("ram-scroll")).toBeVisible();

  const domNodes = () => page.evaluate(() => document.getElementsByTagName("*").length);
  const renderedRows = () => page.locator('[data-testid^="ram-row-"]');
  const renderedAddrs = () =>
    page.$$eval('[data-testid^="ram-row-"]', (rows) => rows.map((row) => Number(row.getAttribute("data-ram-addr"))));
  const isInsideViewport = (addr: number) =>
    page.evaluate((a) => {
      const scroller = document.querySelector('[data-testid="ram-scroll"]');
      const row = document.querySelector('[data-testid="ram-row-' + a + '"]');
      if (!scroller || !row) return false;
      const s = scroller.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      return r.top >= s.top - 1 && r.bottom <= s.bottom + 1;
    }, addr);
  const settle = () => page.waitForTimeout(1500);
  const spacerHeight = () => page.getByTestId("ram-spacer").evaluate((el) => (el as HTMLElement).offsetHeight);

  // Only a window of rows is mounted; the spacer keeps the full 729-row scroll height.
  expect(await domNodes()).toBeLessThan(1500);
  const initialCount = await renderedRows().count();
  expect(initialCount).toBeGreaterThan(0);
  expect(initialCount).toBeLessThan(80);
  await expect(page.getByTestId("ram-row-0")).toBeVisible();
  await expect(page.getByTestId("ram-row-400")).toHaveCount(0);
  expect(await spacerHeight()).toBe(729 * 30);

  // PC row keeps its badge at the start.
  await expect(page.getByTestId("ram-row-0")).toContainText("PC");

  // Scrolling mounts new addresses and unmounts the old ones.
  await page.getByTestId("ram-scroll").evaluate((el) => {
    el.scrollTop = 12000;
  });
  await expect(page.getByTestId("ram-row-0")).toHaveCount(0);
  await expect.poll(async () => Math.min(...(await renderedAddrs()))).toBeGreaterThan(300);
  expect(await renderedRows().count()).toBeLessThan(80);
  expect(await domNodes()).toBeLessThan(1500);

  // Quick jump to SP (728) scrolls to the end and highlights + focuses the row.
  await page.getByRole("button", { name: "SP", exact: true }).click();
  await expect(page.getByTestId("ram-row-728")).toBeVisible();
  await settle();
  await expect(page.getByTestId("ram-row-728")).toHaveAttribute("data-jump-target", "true");
  await expect(page.getByTestId("ram-row-728")).toContainText("SP");
  expect(await isInsideViewport(728)).toBe(true);
  await expect(page.getByTestId("ram-row-728")).toBeFocused();

  // Quick jump to 100 centers the row.
  await page.getByRole("button", { name: "100", exact: true }).click();
  await expect(page.getByTestId("ram-row-100")).toBeVisible();
  await settle();
  expect(await isInsideViewport(100)).toBe(true);
  await expect(page.getByTestId("ram-row-728")).toHaveCount(0);

  // Quick jump to 200.
  await page.getByRole("button", { name: "200", exact: true }).click();
  await expect(page.getByTestId("ram-row-200")).toBeVisible();
  await settle();
  expect(await isInsideViewport(200)).toBe(true);

  // Addr input + Go jumps to 728.
  await page.getByLabel("Jump to RAM address").fill("728");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.getByTestId("ram-row-728")).toBeVisible();
  await settle();
  expect(await isInsideViewport(728)).toBe(true);

  // PC jump returns to the program counter (0 before execution).
  await page.getByRole("button", { name: "PC", exact: true }).click();
  await expect(page.getByTestId("ram-row-0")).toBeVisible();
  await settle();
  expect(await isInsideViewport(0)).toBe(true);

  // Start jump.
  await page.getByRole("button", { name: "200", exact: true }).click();
  await settle();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await settle();
  expect(await isInsideViewport(0)).toBe(true);

  // Non-zero filter shrinks the list (spacer) but keeps PC and SP rows.
  await page.getByLabel("Non-zero").check();
  await expect.poll(spacerHeight).toBeLessThan(729 * 30);
  const filteredHeight = await spacerHeight();
  expect(filteredHeight % 30).toBe(0);
  await page.getByRole("button", { name: "SP", exact: true }).click();
  await expect(page.getByTestId("ram-row-728")).toBeVisible();
  await settle();
  expect(await isInsideViewport(728)).toBe(true);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await settle();
  await expect(page.getByTestId("ram-row-0")).toBeVisible();
  expect(await isInsideViewport(0)).toBe(true);
  // Every rendered row under the filter is non-zero, PC or SP.
  const filteredOk = await page.$$eval('[data-testid^="ram-row-"]', (rows) =>
    rows.every((row) => {
      const cells = row.querySelectorAll('[role="cell"]');
      const value = Number(cells[1]?.textContent ?? "0");
      const addr = Number(row.getAttribute("data-ram-addr"));
      return value !== 0 || addr === 0 || addr === 728;
    }),
  );
  expect(filteredOk).toBe(true);

  await page.getByLabel("Non-zero").uncheck();
  await expect.poll(spacerHeight).toBe(729 * 30);

  // Spanish labels still render in the RAM inspector.
  await page.getByTestId("cpu-lang-toggle").click();
  await expect(page.getByTestId("ram-table")).toBeVisible();

  expect(errors, errors.join("\n")).toEqual([]);
});

test("cpu P2: stale program blocked, Ctrl+Enter in editor, Play stops at Max Cycles, import cap", async ({ page }) => {
  await page.goto("/cpu");
  const editor = page.getByTestId("cpu-source-editor");
  await expect(editor).toBeVisible();

  // Edit without assembling: execution is blocked and status says modified.
  await editor.fill("LDI R0, 7\nHALT");
  await expect(page.getByTestId("cpu-assembly-status")).toHaveAttribute("data-sync", "modified");
  await expect(page.getByTestId("cpu-run-btn")).toBeDisabled();
  await expect(page.getByTestId("cpu-step-btn")).toBeDisabled();
  await expect(page.getByTestId("cpu-play-btn")).toBeDisabled();

  // Ctrl+Enter inside the editor assembles.
  await editor.click();
  await page.keyboard.press("Control+Enter");
  await expect(page.getByTestId("cpu-assembly-status")).toHaveAttribute("data-sync", "ready");
  await expect(page.getByTestId("cpu-run-btn")).toBeEnabled();
  await page.getByTestId("cpu-run-btn").click();
  await expect(page.getByTestId("cpu-reg-R0")).toContainText("7");

  // Play respects Max Cycles.
  await editor.fill("loop: JMP loop");
  await editor.click();
  await page.keyboard.press("Control+Enter");
  await expect(page.getByTestId("cpu-assembly-status")).toHaveAttribute("data-sync", "ready");
  await page.getByTestId("cpu-max-cycles-input").fill("20");
  await page.getByLabel("Playback speed").selectOption("30");
  await page.getByTestId("cpu-play-btn").click();
  await expect(page.getByTestId("cpu-status-badge")).toContainText("MAX_CYCLES", { timeout: 15000 });
  await expect(page.getByTestId("cpu-cycle-count")).toHaveText("20");

  // Oversized import is rejected and the editor is unchanged.
  const before = await editor.inputValue();
  await page.getByTestId("cpu-import-input").setInputFiles({
    name: "big.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, name: "big", source: "NOP\n".repeat(300000) })),
  });
  await expect(page.getByTestId("cpu-error")).toContainText("too large");
  expect(await editor.inputValue()).toBe(before);
});

test("cpu re-QA: Play disabled when halted, error banner dismiss/clear, trace label", async ({ page }) => {
  await page.goto("/cpu");
  const editor = page.getByTestId("cpu-source-editor");
  await editor.fill("LDI R0, 7\nHALT");
  await page.getByTestId("cpu-assemble-btn").click();
  await page.getByTestId("cpu-run-btn").click();
  await expect(page.getByTestId("cpu-status-badge")).toContainText("HALTED");
  await expect(page.getByTestId("cpu-play-btn")).toBeDisabled();
  await expect(page.getByTestId("cpu-play-btn")).toContainText("Play");

  await page.getByTestId("cpu-reset-btn").click();
  await expect(page.getByTestId("cpu-play-btn")).toBeEnabled();

  const bad = {
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 2, name: "x", source: "HALT" })),
  };
  await page.getByTestId("cpu-import-input").setInputFiles(bad);
  await expect(page.getByTestId("cpu-error")).toContainText("schemaVersion must be 1");
  await page.getByTestId("cpu-error-dismiss").click();
  await expect(page.getByTestId("cpu-error")).toHaveCount(0);

  await page.getByTestId("cpu-import-input").setInputFiles(bad);
  await expect(page.getByTestId("cpu-error")).toBeVisible();
  await page.getByTestId("cpu-lang-toggle").click();
  await expect(page.getByTestId("cpu-error")).toHaveCount(0);

  await page.getByTestId("cpu-import-input").setInputFiles(bad);
  await expect(page.getByTestId("cpu-error")).toContainText("schemaVersion debe ser 1");
  await editor.fill("NOP\nHALT");
  await expect(page.getByTestId("cpu-error")).toHaveCount(0);
});
