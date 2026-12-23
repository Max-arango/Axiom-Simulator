import { expect, test, type Page } from "@playwright/test";

const BASE = "";

async function openLab(page: Page) {
  await page.goto(`${BASE}/qutrit`);
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();
}

/**
 * Real mouse-driven HTML5 drag-and-drop. The source is scrolled into view and the
 * target is checked to be inside the viewport, so the pointer path is genuine.
 */
async function dragGateTo(page: Page, gateTestId: string, laneTestId: string) {
  const source = page.getByTestId(gateTestId);
  const target = page.getByTestId(laneTestId);
  await source.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box && viewport) {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }
  await source.dragTo(target);
}

test("qutrit P1 theme toggle persists and switches to light", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) hydrationErrors.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (/hydrat/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await openLab(page);
  const root = page.getByTestId("qutrit-workbench");
  await expect(root).toHaveAttribute("data-qutrit-theme", "dark");

  await page.getByTestId("qutrit-theme-toggle").click();
  await expect(root).toHaveAttribute("data-qutrit-theme", "light");
  await expect(root).not.toHaveClass(/(^|\s)dark(\s|$)/);
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-qutrit-theme"))).toBe("light");
  const bg = await root.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(250, 249, 245)");

  await page.reload();
  await expect(page.getByTestId("qutrit-workbench")).toHaveAttribute("data-qutrit-theme", "light");

  await page.getByTestId("qutrit-theme-toggle").click();
  await expect(page.getByTestId("qutrit-workbench")).toHaveAttribute("data-qutrit-theme", "dark");
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-qutrit-theme"))).toBe("dark");
  expect(hydrationErrors).toEqual([]);
});

test("qutrit P1 stored light theme hydrates without mismatch", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("axiom-qutrit-theme", "light");
    window.localStorage.setItem("axiom-lang", "es");
  });
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) hydrationErrors.push(message.text());
  });
  await openLab(page);
  await expect(page.getByTestId("qutrit-workbench")).toHaveAttribute("data-qutrit-theme", "light");
  await expect(page.getByTestId("qutrit-workbench")).toHaveAttribute("lang", "es");
  expect(hydrationErrors).toEqual([]);
});

test("qutrit P1 EN/ES toggle translates UI and persists in axiom-lang", async ({ page }) => {
  await openLab(page);
  await expect(page.getByTestId("qutrit-save")).toContainText("Save");
  await page.getByTestId("qutrit-lang-toggle").click();
  await expect(page.getByTestId("qutrit-save")).toContainText("Guardar");
  await expect(page.getByRole("tab", { name: "Matriz de densidad" })).toBeVisible();
  await expect(page.getByText("Paleta de compuertas")).toBeVisible();
  await expect(page.getByRole("link", { name: /Simulador/ })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-lang"))).toBe("es");

  await page.reload();
  await expect(page.getByTestId("qutrit-save")).toContainText("Guardar");

  await page.getByTestId("qutrit-lang-toggle").click();
  await expect(page.getByTestId("qutrit-save")).toContainText("Save");
  await expect(page.getByRole("tab", { name: "Density Matrix" })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("axiom-lang"))).toBe("en");
});

test("qutrit P1 shortcuts help dialog via ? button, ? key and Esc", async ({ page }) => {
  await openLab(page);
  const dialog = page.getByTestId("qutrit-shortcuts-dialog");
  await expect(dialog).toHaveCount(0);

  await page.getByTestId("qutrit-shortcuts-button").click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Keyboard shortcuts");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("?");
  await expect(dialog).toHaveCount(0);

  // Shortcuts are ignored while typing in an input.
  await page.getByTestId("qutrit-noise-p").focus();
  await page.keyboard.press("?");
  await expect(dialog).toHaveCount(0);
  await page.getByTestId("qutrit-noise-p").blur();

  // Dialog text follows the language toggle.
  await page.getByTestId("qutrit-lang-toggle").click();
  await page.getByTestId("qutrit-shortcuts-button").click();
  await expect(dialog).toContainText("Atajos de teclado");
  await page.getByTestId("qutrit-shortcuts-close").click();
  await expect(dialog).toHaveCount(0);
});

test("qutrit P1 keyboard playhead, undo and redo", async ({ page }) => {
  await openLab(page);
  await page.getByTestId("qutrit-gate-X3").click();
  await page.getByTestId("qutrit-gate-Z3").click();
  await page.getByTestId("qutrit-gate-H3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(3);
  await expect(page.getByTestId("qutrit-scrubber")).toHaveValue("3");

  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("qutrit-scrubber")).toHaveValue("2");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("qutrit-scrubber")).toHaveValue("3");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("qutrit-scrubber")).toHaveValue("3");
  // Playback stops automatically at the end.
  await expect(page.getByTestId("qutrit-play")).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await page.getByTestId("qutrit-undo").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);
  await page.keyboard.press("Control+Shift+z");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await page.getByTestId("qutrit-redo").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(3);

  await page.keyboard.press("r");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(3);
});

test("qutrit P1 drag-and-drop gate from palette onto q1 wire", async ({ page }) => {
  await openLab(page);
  await page.getByRole("group", { name: "Qutrit count" }).getByRole("button", { name: "2-Qutrit" }).click();
  await page.getByTestId("qutrit-gate-X3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);

  // Drop H3 on the q1 lane of the append slot (end of circuit).
  await dragGateTo(page, "qutrit-gate-H3", "qutrit-drop-lane-1-1");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await expect(page.getByTestId("qutrit-step").nth(1)).toContainText("H3");

  // Drop Z3 onto the q0 lane of the first step: inserted before it.
  await dragGateTo(page, "qutrit-gate-Z3", "qutrit-drop-lane-0-0");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(3);

  // Click-to-add still appends on the palette's selected target.
  await page.getByTestId("qutrit-gate-X3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(4);

  // Keyboard activation of a palette button still works.
  await page.getByTestId("qutrit-gate-Z3").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(5);
});

test("qutrit P1 drag-and-drop onto empty circuit and two-qutrit gate onto q0", async ({ page }) => {
  await openLab(page);
  await dragGateTo(page, "qutrit-gate-H3", "qutrit-drop-lane-0-0");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);
  await expect(page.getByTestId("qutrit-step").first()).toContainText("H3");

  await page.getByRole("group", { name: "Qutrit count" }).getByRole("button", { name: "2-Qutrit" }).click();
  // The two-qutrit palette sits below the fold next to the circuit: use a tall viewport.
  await page.setViewportSize({ width: 1280, height: 1700 });
  await dragGateTo(page, "qutrit-gate-CSUM", "qutrit-drop-lane-0-0");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);
  await expect(page.getByTestId("qutrit-step").first()).toContainText("CSUM");
});

test("qutrit P1 mobile 360px: no horizontal overflow and touch targets >= 40px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openLab(page);
  await page.getByTestId("qutrit-gate-X3").click();
  await page.getByTestId("qutrit-gate-H3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);

  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(overflow.doc).toBeLessThanOrEqual(360);
  expect(overflow.body).toBeLessThanOrEqual(360);

  const selectors = [
    '[data-testid="qutrit-save"]',
    '[data-testid="qutrit-export"]',
    '[data-testid="qutrit-share"]',
    '[data-testid="qutrit-import-trigger"]',
    '[data-testid="qutrit-theme-toggle"]',
    '[data-testid="qutrit-lang-toggle"]',
    '[data-testid="qutrit-shortcuts-button"]',
    '[data-testid="qutrit-undo"]',
    '[data-testid="qutrit-redo"]',
    'a[href="/simulator"]',
    '[role="group"][aria-label] button',
    '[data-testid^="qutrit-preset-"]',
    '[data-testid^="qutrit-gate-"]',
    '[data-testid^="qutrit-initial-"]',
    '[data-testid="qutrit-clear"]',
    '[data-testid="qutrit-play"]',
    '[data-testid="qutrit-step-prev"]',
    '[data-testid="qutrit-step-next"]',
    '[data-testid^="qutrit-move-up-"]',
    '[data-testid^="qutrit-move-down-"]',
    '[data-testid^="qutrit-insert-"]',
    '[data-testid^="qutrit-remove-"]',
    '[role="tab"]',
  ];
  const small: string[] = [];
  for (const selector of selectors) {
    const items = page.locator(selector);
    const count = await items.count();
    expect(count, selector).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await items.nth(i).boundingBox();
      if (!box || box.height < 40) small.push(`${selector}[${i}] h=${box?.height ?? "none"}`);
    }
  }
  expect(small, small.join("\n")).toEqual([]);
});

test("qutrit 2A 3-qutrit canvas: initial states, placed-gate drag, delete and tooltips", async ({ page }) => {
  await openLab(page);
  await page.getByRole("group", { name: "Qutrit count" }).getByRole("button", { name: "three qutrits" }).click();
  await expect(page.getByTestId("qutrit-wire-initial-2")).toBeVisible();
  await page.getByTestId("qutrit-wire-initial-2").selectOption("w");
  await page.getByTestId("qutrit-wire-initial-0").selectOption("+");

  await page.getByTestId("qutrit-gate-X3").click();
  await page.getByTestId("qutrit-gate-H3").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await expect(page.getByTestId("qutrit-step").nth(0)).toContainText("X3");

  // Drag placed X3 to the end of the circuit: order becomes H3, X3.
  await page.getByTestId("qutrit-step").nth(0).dragTo(page.getByTestId("qutrit-drop-lane-2-0"));
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await expect(page.getByTestId("qutrit-step").nth(0)).toContainText("H3");
  await expect(page.getByTestId("qutrit-step").nth(1)).toContainText("X3");

  // Move the first (single-qutrit) gate onto wire q2 of the first slot.
  await page.getByTestId("qutrit-step").nth(1).dragTo(page.getByTestId("qutrit-drop-lane-0-2"));
  await expect(page.getByTestId("qutrit-step")).toHaveCount(2);
  await expect(page.getByTestId("qutrit-step").nth(0)).toContainText("X3");


  // Tooltip on palette hover and placed gate focus.
  await page.getByTestId("qutrit-gate-Z3").hover();
  await expect(page.getByRole("tooltip").first()).toBeVisible();
  await page.mouse.move(0, 0);
  await page.getByTestId("qutrit-step").nth(0).hover();
  if (process.env.QUTRIT_2A_SHOT_DIR) {
    await page.getByTestId("qutrit-circuit-steps").scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.QUTRIT_2A_SHOT_DIR + "/qutrit-2a-3q-canvas.png" });
  }

  // Delete via the visible x button and via the Delete key.
  await page.getByTestId("qutrit-step").nth(0).hover();
  await page.getByTestId("qutrit-remove-0").click();
  await expect(page.getByTestId("qutrit-step")).toHaveCount(1);
  await page.getByTestId("qutrit-step").first().click();
  await page.keyboard.press("Delete");
  await expect(page.getByTestId("qutrit-step")).toHaveCount(0);
});


test("qutrit 2A mobile 360px three-qutrit mode has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page);
  await page.getByRole("group", { name: "Qutrit count" }).getByRole("button", { name: "three qutrits" }).click();
  await page.getByTestId("qutrit-gate-H3").click();
  await expect(page.getByTestId("qutrit-wire-initial-2")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByTestId("qutrit-step").first().click();
  await expect(page.getByTestId("qutrit-remove-0")).toBeVisible();
  if (process.env.QUTRIT_2A_SHOT_DIR) {
    await page.getByTestId("qutrit-circuit-steps").scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.QUTRIT_2A_SHOT_DIR + "/qutrit-2a-mobile-360.png" });
  }
});
