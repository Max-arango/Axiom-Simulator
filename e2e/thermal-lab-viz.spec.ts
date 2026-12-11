import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

mkdirSync("/opt/cursor/artifacts", { recursive: true });

/**
 * Thermal Lab instrument: presets, colormap, flux and isotherms, the probe
 * chart, and snapshot export. Existing playback specs keep the older controls.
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

test("presets, colormap, flux, probe chart, and export render without console errors", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByTestId("thermal-colorbar")).toBeVisible();
  await expect(page.getByTestId("thermal-colorbar")).toContainText("arb.");
  await expect(page.getByTestId("thermal-chart")).toContainText("Tmax");
  await expect(page.getByTestId("thermal-chart")).toContainText("Tmean");
  await expect(page.getByTestId("thermal-chart")).toContainText("Tmin");
  await expect(page.getByTestId("thermal-chart")).toContainText("Tprobe");
  await expect(page.getByTestId("thermal-energy")).toContainText("thermal energy");
  await expect(page.getByTestId("thermal-cfl-badge")).toContainText("≤ 0.5");
  await expect(page.getByRole("radio", { name: "FTCS Explicit" })).toBeChecked();

  await page.getByRole("button", { name: "Viridis" }).click();
  await expect(page.getByRole("button", { name: "Viridis" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Inferno" })).toHaveAttribute("aria-pressed", "false");

  const flux = page.getByRole("button", { name: "Heat flux overlay" });
  await flux.click();
  await expect(flux).toHaveAttribute("aria-pressed", "true");
  const isotherms = page.getByTitle("Isotherms");
  await isotherms.click();
  await expect(isotherms).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Contour count").fill("6");
  await expect(page.getByLabel("Contour count")).toHaveValue("6");
  await expect(canvas).toBeVisible();

  await clickContent(page, canvas, 0.5, 0.42);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toBeVisible();
  await expect(probe).toContainText("Temperature:");
  await expect(probe).toContainText("|q|:");
  await expect(page.getByTestId("thermal-hover")).toBeVisible();
  await expect(page.getByTestId("thermal-hover")).toContainText("T =");
  await expect(page.getByTestId("thermal-hover")).toContainText("|q| =");
  await expect(page.getByTestId("thermal-series-probe")).toBeVisible();
  await expect(page.getByTestId("thermal-series-max")).toBeVisible();

  await page.getByTestId("thermal-preset-adiabatic-hot-spot").click();
  await expect(page.getByRole("radio", { name: "Adiabatic" })).toBeChecked();
  await expect(page.getByTestId("thermal-invariants")).toContainText("energy conserved");
  await expect(page.getByTestId("thermal-energy")).toContainText(/drift/i);
  await expect(canvas).toBeVisible();

  await page.getByTestId("thermal-preset-copper-conduction").click();
  await expect(page.getByRole("radio", { name: "Copper" })).toBeChecked();
  await expect(page.getByTestId("thermal-material-properties")).toContainText("k=401");
  await expect(page.getByTestId("thermal-colorbar")).toContainText("°C");
  await expect(page.getByTestId("thermal-method")).toHaveText("FTCS");
  await expect(page.getByText(/\(stable\)/)).toBeVisible();

  await page.getByTestId("thermal-preset-thermal-dipole").click();
  await expect(page.getByRole("radio", { name: "Dipole" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Coolwarm" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("thermal-invariants")).toContainText("maximum principle held");
  await expect(canvas).toBeVisible();

  await page.getByTestId("thermal-preset-standing-wave").click();
  await expect(page.getByLabel("Initial condition")).toHaveValue("expression");
  await expect(page.getByTestId("thermal-expression")).toHaveValue("sin(pi*x)*sin(pi*y)");
  await expect(page.getByRole("button", { name: "Viridis" })).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toBeVisible();

  await page.getByTestId("thermal-preset-aluminum-quench").click();
  await expect(page.getByRole("radio", { name: "Aluminum" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Plate sources" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Dirichlet" })).toBeChecked();
  await expect(canvas).toBeVisible();

  await page.getByTestId("thermal-preset-stiff-crank-nicolson").click();
  await expect(page.getByRole("radio", { name: "Crank-Nicolson Implicit" })).toBeChecked();
  await expect(page.getByTestId("thermal-method")).toHaveText("Crank-Nicolson");
  await expect(page.getByTestId("thermal-cfl-badge")).toContainText("unconditionally stable");
  await expect(page.getByText(/\(unconditionally stable\)/)).toBeVisible();
  await expect(page.getByTestId("thermal-cn-note")).toContainText("Crank");
  await expect(page.getByText("Numerical instability")).toHaveCount(0);
  await expect(canvas).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-lab-stiff.png" });

  await page.getByRole("button", { name: "Spanish" }).click();
  await expect(page.getByText("Ejemplos / Ajustes")).toBeVisible();
  await expect(page.getByText("Grid size:")).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByText("Examples / Presets")).toBeVisible();

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "JSON snapshot" }).click();
  const json = await jsonDownload;
  expect(json.suggestedFilename()).toBe("thermal-field.json");
  const jsonPath = await json.path();
  if (!jsonPath) throw new Error("missing JSON download");
  const jsonText = readFileSync(jsonPath, "utf8");
  expect(jsonText).toContain("axiom.field-snapshot/1");
  expect(jsonText).toContain("Crank-Nicolson");

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "CSV snapshot" }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toBe("thermal-field.csv");
  const csvPath = await csv.path();
  if (!csvPath) throw new Error("missing CSV download");
  const csvText = readFileSync(csvPath, "utf8");
  expect(csvText).toContain("x,y,u");
  expect(csvText).toContain("# method,Crank-Nicolson");

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const pngDownload = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "PNG image" }).click();
  const png = await pngDownload;
  expect(png.suggestedFilename()).toBe("thermal-field.png");
  const pngPath = await png.path();
  if (!pngPath) throw new Error("missing PNG download");
  const pngBytes = readFileSync(pngPath);
  expect(pngBytes.length).toBeGreaterThan(5000);
  expect(pngBytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(canvas).toBeVisible();
  await expect(page.getByTestId("thermal-preset-copper-conduction")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-lab-mobile.png" });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByTitle("Reset All").click();
  await expect(page.getByLabel("Initial condition")).toHaveValue("hot-center");
  await expect(page.getByRole("radio", { name: "FTCS Explicit" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Lab" })).toBeChecked();
  await expect(page.getByTestId("thermal-step")).toHaveText(/Step: 1\//);

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
