import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

function trackErrors(page: Page) {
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
  return errors;
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth);
}

const tourCard = (page: Page) => page.getByTestId("notebook-tour-card");
const progress = (page: Page) => page.getByTestId("notebook-tour-progress");

async function skipTour(page: Page) {
  await expect(tourCard(page)).toBeVisible();
  await page.getByTestId("notebook-tour-skip").click();
  await expect(tourCard(page)).toHaveCount(0);
}

test.describe("notebook guided tour", () => {
  test("auto-opens on first visit, steps with Next/Back/keyboard, persists dismissal, replays from Tutorial", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/simulator/notebook");
    await expect(tourCard(page)).toBeVisible();
    await expect(progress(page)).toHaveText("Step 1 of 7");
    await expect(page.getByTestId("notebook-tour-back")).toBeDisabled();

    await page.getByTestId("notebook-tour-next").click();
    await expect(progress(page)).toHaveText("Step 2 of 7");
    await page.getByTestId("notebook-tour-back").click();
    await expect(progress(page)).toHaveText("Step 1 of 7");
    await page.keyboard.press("ArrowRight");
    await expect(progress(page)).toHaveText("Step 2 of 7");

    // Interactive "Try it" adds a text cell.
    const before = await page.locator("[data-cell-id]").count();
    await page.getByTestId("notebook-tour-try").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(before + 1);

    for (let step = 3; step <= 7; step++) {
      await page.getByTestId("notebook-tour-next").click();
      await expect(progress(page)).toHaveText(`Step ${step} of 7`);
    }
    await expect(page.getByTestId("notebook-tour-next")).toHaveText(/Finish/);
    await page.getByTestId("notebook-tour-next").click();
    await expect(tourCard(page)).toHaveCount(0);
    expect(await page.evaluate(() => window.localStorage.getItem("axiom-notebook-tour-v1"))).toBe("done");

    await page.reload();
    await expect(page.getByTestId("notebook-root")).toBeVisible();
    await page.waitForTimeout(500);
    await expect(tourCard(page)).toHaveCount(0);

    await page.getByTestId("tutorial-button").click();
    await expect(tourCard(page)).toBeVisible();
    await expect(progress(page)).toHaveText("Step 1 of 7");
    await page.keyboard.press("Escape");
    await expect(tourCard(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("tour is bilingual and fits a 360px viewport", async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => window.localStorage.setItem("axiom-lang", "es"));
    await page.goto("/simulator/notebook");
    await expect(tourCard(page)).toBeVisible();
    await expect(progress(page)).toHaveText("Paso 1 de 7");
    await expect(page.getByTestId("notebook-tour-next")).toHaveText(/Siguiente/);
    for (let step = 1; step <= 7; step++) {
      const box = await tourCard(page).boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(360);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(740);
      }
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      if (step < 7) await page.getByTestId("notebook-tour-next").click();
    }
    expect(errors).toEqual([]);
  });
});

test.describe("notebook cells and lab blocks", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("axiom-notebook-tour-v1", "done"));
  });

  test("adds, edits, runs, reorders, duplicates and deletes cells", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/simulator/notebook");
    await expect(page.getByTestId("notebook-root")).toBeVisible();
    await expect(tourCard(page)).toHaveCount(0);

    const initial = await page.locator("[data-cell-id]").count();
    await page.getByTestId("add-expression").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(initial + 1);
    const expr = page.getByTestId("expression-source").last();
    await expr.fill("x^2 + 1");
    await expect(page.getByTestId("cell-expression").last()).toContainText("x^2 + 1");

    await page.getByTestId("add-markdown").click();
    await page.getByTestId("markdown-source").last().fill("# Hello notebook");
    await expect(page.getByTestId("cell-markdown").last()).toContainText("Hello notebook");

    await page.getByTestId("run-all").click();
    await expect(page.getByTestId("notebook-status")).toContainText(/Evaluated \d+ cells/);

    const ids = () => page.locator("[data-cell-id]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cell-id")));
    const orderBefore = await ids();
    await page.getByTestId("cell-markdown").last().getByTestId("cell-up").click();
    const orderAfter = await ids();
    expect(orderAfter).not.toEqual(orderBefore);
    expect([...orderAfter].sort()).toEqual([...orderBefore].sort());

    const count = await page.locator("[data-cell-id]").count();
    await page.locator("[data-cell-id]").last().getByTestId("cell-duplicate").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(count + 1);
    await page.locator("[data-cell-id]").last().getByTestId("cell-delete").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(count);

    await page.getByTestId("undo").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(count + 1);
    expect(errors).toEqual([]);
  });

  test("inserts ternary, qutrit and cpu lab blocks with working links and presets", async ({ page, context }) => {
    const errors = trackErrors(page);
    await page.goto("/simulator/notebook");
    await expect(page.getByTestId("notebook-root")).toBeVisible();

    for (const lab of ["ternary", "qutrit", "cpu"] as const) {
      await page.getByTestId("add-lab").click();
      await page.getByTestId(`add-lab-${lab}`).click();
      await expect(page.getByTestId(`lab-cell-${lab}`)).toHaveCount(1);
    }

    const ternary = page.getByTestId("lab-cell-ternary");
    const ternaryHref = await ternary.getByTestId("lab-open").getAttribute("href");
    expect(ternaryHref).toMatch(/^\/ternary#s=v1b\./);
    await ternary.getByTestId("lab-link").fill("javascript:alert(1)");
    await expect(ternary.getByTestId("lab-link-error")).toBeVisible();
    await ternary.getByTestId("lab-preset").selectOption("ternary-min");
    await expect(ternary.getByTestId("lab-link")).toHaveValue(/\/ternary#s=v1b\./);
    await ternary.getByTestId("lab-title").fill("My MIN circuit");

    const qutrit = page.getByTestId("lab-cell-qutrit");
    await qutrit.getByTestId("lab-preset").selectOption("qutrit-ghz3");
    await expect(qutrit.getByTestId("lab-qutrits")).toHaveValue("3");
    const qutritHref = await qutrit.getByTestId("lab-open").getAttribute("href");
    expect(qutritHref).toMatch(/^\/qutrit#s=v1b\./);

    const cpu = page.getByTestId("lab-cell-cpu");
    await cpu.getByTestId("lab-preset").selectOption("cpu-factorial");
    await expect(cpu.getByTestId("lab-assembly")).toHaveValue(/CALL fact/);
    await cpu.getByTestId("lab-assembly").fill("; custom\nLDI R0, 5\nHALT");
    await expect(cpu.getByTestId("lab-open")).toHaveAttribute("href", "/cpu");

    // Shared links really load the referenced circuit in each lab.
    const labPage = await context.newPage();
    await labPage.goto(ternaryHref ?? "/ternary");
    await expect(labPage.getByText("Shared circuit loaded")).toBeVisible();
    await labPage.goto(qutritHref ?? "/qutrit");
    await expect(labPage.getByText("Shared circuit loaded")).toBeVisible();
    await labPage.close();

    // Autosave keeps lab cells across reload.
    await page.reload();
    await expect(page.getByTestId("lab-cell-cpu").getByTestId("lab-assembly")).toHaveValue(/LDI R0, 5/);
    await expect(ternary.getByTestId("lab-title")).toHaveValue("My MIN circuit");
    expect(errors).toEqual([]);
  });

  test("exports JSON and Markdown with lab cells and imports them back", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/simulator/notebook");
    await expect(page.getByTestId("notebook-root")).toBeVisible();
    for (const lab of ["ternary", "qutrit", "cpu"] as const) {
      await page.getByTestId("add-lab").click();
      await page.getByTestId(`add-lab-${lab}`).click();
    }
    const total = await page.locator("[data-cell-id]").count();

    await page.getByTestId("export-menu-button").click();
    const [jsonDownload] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-json").click()]);
    const jsonPath = await jsonDownload.path();
    expect(jsonDownload.suggestedFilename()).toMatch(/\.mathsim\.json$/);
    const json = JSON.parse(readFileSync(jsonPath ?? "", "utf8")) as { cells: { kind: string; lab?: string }[] };
    expect(json.cells.filter((c) => c.kind === "lab").map((c) => c.lab)).toEqual(["ternary", "qutrit", "cpu"]);

    await page.getByTestId("export-menu-button").click();
    const [mdDownload] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-markdown").click()]);
    expect(mdDownload.suggestedFilename()).toMatch(/\.md$/);
    const mdPath = await mdDownload.path();
    expect(readFileSync(mdPath ?? "", "utf8")).toContain("```axiom-lab");

    // Clear by deleting all cells, then import Markdown and JSON.
    while ((await page.locator("[data-cell-id]").count()) > 0) {
      await page.locator("[data-cell-id]").first().getByTestId("cell-delete").click();
    }
    await expect(page.getByTestId("notebook-empty")).toBeVisible();
    await page.getByTestId("import-input").setInputFiles(mdPath ?? "");
    await expect(page.locator("[data-cell-id]")).toHaveCount(total);
    await expect(page.locator("[data-cell-kind=lab]")).toHaveCount(3);

    while ((await page.locator("[data-cell-id]").count()) > 0) {
      await page.locator("[data-cell-id]").first().getByTestId("cell-delete").click();
    }
    await page.getByTestId("import-input").setInputFiles(jsonPath ?? "");
    await expect(page.locator("[data-cell-id]")).toHaveCount(total);
    await expect(page.getByTestId("lab-cell-cpu").getByTestId("lab-assembly")).toHaveValue(/fib_loop/);
    expect(errors).toEqual([]);
  });

  test("empty state offers a starter notebook", async ({ page }) => {
    await page.goto("/simulator/notebook");
    await expect(page.getByTestId("notebook-root")).toBeVisible();
    while ((await page.locator("[data-cell-id]").count()) > 0) {
      await page.locator("[data-cell-id]").first().getByTestId("cell-delete").click();
    }
    await page.getByTestId("empty-starter").click();
    await expect(page.locator("[data-cell-id]")).toHaveCount(3);
  });

  for (const width of [1280, 360]) {
    test(`no horizontal overflow at ${width}px with lab cells, light theme and Spanish`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.setViewportSize({ width, height: width === 360 ? 740 : 800 });
      await page.goto("/simulator/notebook");
      await expect(page.getByTestId("notebook-root")).toBeVisible();
      for (const lab of ["ternary", "qutrit", "cpu"] as const) {
        await page.getByTestId("add-lab").click();
        await page.getByTestId(`add-lab-${lab}`).click();
      }
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByTestId("theme-toggle").click();
      await expect(page.getByTestId("notebook-root")).toHaveAttribute("data-nb-theme", "light");
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByTestId("lang-toggle").click();
      await expect(page.getByTestId("run-all")).toContainText("Ejecutar todo");
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByTestId("tutorial-button").click();
      await expect(tourCard(page)).toBeVisible();
      await expect(progress(page)).toHaveText("Paso 1 de 7");
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
});
