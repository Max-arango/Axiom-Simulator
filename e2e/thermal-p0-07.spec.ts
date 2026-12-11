import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

mkdirSync("/opt/cursor/artifacts", { recursive: true });

/**
 * P0-07 flows that the recovery spec does not lock:
 * unstable dt must refuse with the FTCS message (no leftover field),
 * a valid grid-size edit must retarget the probe,
 * a viewport resize must keep the same node,
 * visualization mode must survive blur and a parameter edit,
 * and stepping time must update the open probe.
 */

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

function unexpected(errors: string[]): string[] {
  return errors.filter((line) => {
    if (/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(line)) return false;
    if (/Failed to load resource: the server responded with a status of 404/.test(line)) return false;
    return true;
  });
}

async function clickContent(page: Page, canvas: Locator, ux: number, uy: number): Promise<void> {
  const point = await canvas.evaluate((el, rel) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const borderLeft = parseFloat(style.borderLeftWidth) || 0;
    const borderTop = parseFloat(style.borderTopWidth) || 0;
    return {
      x: rect.left + borderLeft + rel.ux * el.clientWidth,
      y: rect.top + borderTop + rel.uy * el.clientHeight,
    };
  }, { ux, uy });
  await page.mouse.click(point.x, point.y);
}

function dtInput(page: Page): Locator {
  return page.locator('label:has-text("dt")').locator("..").locator('input[type="number"]');
}

function gridInputs(page: Page): Locator {
  return page.locator("label", { hasText: "Grid size:" }).locator("xpath=..").locator('input[type="number"]');
}

test("unstable dt is refused with a structured message and does not keep a field on screen", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await page.locator("select").selectOption("uniform");

  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();
  // Interior node 30 of the default 50. Uniform value is 1; this probe must
  // disappear with the field when the solver refuses, not linger as live data.
  await clickContent(page, canvas, 30 / 49, 20 / 49);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toContainText("Temperature: 1.0000");

  await page.getByTitle("Heat flux mode").click();
  await expect(page.getByTitle("Heat flux mode")).toHaveAttribute("aria-pressed", "true");

  const dt = dtInput(page);
  const stableDt = await dt.inputValue();
  await expect(page.getByText(/rx\+ry: 0\.4000 \(stable\)/)).toBeVisible();

  // A smaller valid step stays on screen and scales rx+ry (0.01/dt_default * 0.4).
  await dt.fill("0.01");
  await dt.blur();
  await expect(canvas).toBeVisible();
  await expect(page.getByText(/rx\+ry: 0\.2401 \(stable\)/)).toBeVisible();
  await expect(probe).toContainText("Temperature: 1.0000");

  // alpha=0.5, n=50, dt=0.1 => rx+ry ≈ 2.40 > 1/2. The solver throws;
  // the workspace must show the FTCS message and unmount the field.
  await dt.fill("0.1");
  await dt.blur();
  await expect(page.getByText("Numerical instability")).toBeVisible();
  await expect(page.getByText(/FTCS requires: rx \+ ry ≤ 0\.5/)).toBeVisible();
  await expect(page.getByText(/rx\+ry=.*> 0\.5/)).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await expect(probe).toHaveCount(0);
  await expect(page.getByText(/rx\+ry:/)).toHaveCount(0);
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-p0-07-unstable-dt.png" });

  await dt.fill(stableDt);
  await dt.blur();
  await expect(canvas).toBeVisible();
  await expect(page.getByText(/rx\+ry: 0\.4000 \(stable\)/)).toBeVisible();
  await expect(page.getByText("Numerical instability")).toHaveCount(0);
  // Mode lives outside the solver result, so the refusal must not clear it.
  await expect(page.getByTitle("Heat flux mode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTitle("Temperature mode")).toHaveAttribute("aria-pressed", "false");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("a valid grid-size edit keeps a stable field and the probe hits the new node", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await page.locator("select").selectOption("uniform");
  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();

  const grids = gridInputs(page);
  await expect(grids).toHaveCount(2);
  await expect(grids.nth(0)).toHaveValue("50");
  await expect(grids.nth(1)).toHaveValue("50");

  await grids.nth(0).fill("30");
  await grids.nth(1).fill("30");
  await expect(grids.nth(0)).toHaveValue("30");
  await expect(grids.nth(1)).toHaveValue("30");
  // Default dt on a 30-node grid is inside the FTCS limit (rx+ry ≈ 0.1401).
  await expect(page.getByText(/rx\+ry: 0\.1401 \(stable\)/)).toBeVisible();
  await expect(page.getByText(/Step: 1\//)).toBeVisible();
  await expect(canvas).toBeVisible();

  // Node 15 of 30 sits at 15/29. x = -5 + 15/29*10 = 0.1724 → 0.17.
  await clickContent(page, canvas, 15 / 29, 15 / 29);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toContainText("Position: (0.17, 0.17)");
  await expect(probe).toContainText("Temperature: 1.0000");
  await expect(probe).not.toContainText("NaN");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("resizing the viewport keeps the probed node and a later click maps the same way", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await page.locator("select").selectOption("uniform");
  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();

  const before = await canvas.evaluate((c) => ({ w: c.width, h: c.height }));
  expect(before.w).toBeGreaterThan(200);
  expect(before.h).toBeGreaterThan(200);

  // Node 30 of 50, above the midline. Physical position must not depend on
  // the bitmap size.
  const ux = 30 / 49;
  const uy = 20 / 49;
  await clickContent(page, canvas, ux, uy);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toContainText("Position: (1.12, -0.92)");
  await expect(probe).toContainText("Temperature: 1.0000");

  await page.setViewportSize({ width: 1024, height: 640 });
  await expect.poll(async () => canvas.evaluate((c) => `${c.width}x${c.height}`)).not.toBe(`${before.w}x${before.h}`);
  const after = await canvas.evaluate((c) => ({ w: c.width, h: c.height }));
  expect(after.w).toBeGreaterThan(200);
  expect(after.h).toBeGreaterThan(200);

  // The open probe is a physical node, so the readout survives the resize.
  await expect(probe).toContainText("Position: (1.12, -0.92)");
  await expect(probe).toContainText("Temperature: 1.0000");

  await clickContent(page, canvas, ux, uy);
  await expect(probe).toContainText("Position: (1.12, -0.92)");
  await expect(probe).toContainText("Temperature: 1.0000");
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-p0-07-resize.png" });

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("visualization mode survives blur, switching, and a parameter edit", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();

  const alpha = page.locator('label:has-text("α (diffusivity)")').locator("..").locator('input[type="number"]');
  await expect(alpha).toHaveValue("0.5");

  const temperature = page.getByTitle("Temperature mode");
  const gradient = page.getByTitle("Gradient mode");
  const flux = page.getByTitle("Heat flux mode");

  await gradient.click();
  await gradient.blur();
  await expect(gradient).toHaveAttribute("aria-pressed", "true");
  await expect(temperature).toHaveAttribute("aria-pressed", "false");
  await expect(flux).toHaveAttribute("aria-pressed", "false");

  await flux.click();
  await flux.blur();
  await expect(flux).toHaveAttribute("aria-pressed", "true");
  await expect(gradient).toHaveAttribute("aria-pressed", "false");
  await expect(temperature).toHaveAttribute("aria-pressed", "false");
  await expect(alpha).toHaveValue("0.5");

  await alpha.fill("0.25");
  await alpha.blur();
  await expect(alpha).toHaveValue("0.25");
  await expect(flux).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("select")).toHaveValue("hot-center");
  await expect(canvas).toBeVisible();
  await expect(page.getByText(/\(stable\)/)).toBeVisible();

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("stepping time updates the open probe and stepping back restores it", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await page.locator("select").selectOption("uniform");
  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();

  // Node 48 is the last interior column. One FTCS step with rx=0.2 pulls it
  // toward the Dirichlet 0 neighbor: 1 + 0.2*(0-2+1) = 0.8. The position stays.
  await clickContent(page, canvas, 48 / 49, 20 / 49);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toContainText("Position: (4.80, -0.92)");
  await expect(probe).toContainText("Temperature: 1.0000");

  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/Step: 2\//)).toBeVisible();
  await expect(probe).toContainText("Position: (4.80, -0.92)");
  await expect(probe).toContainText("Temperature: 0.8000");

  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/Step: 1\//)).toBeVisible();
  await expect(probe).toContainText("Temperature: 1.0000");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
