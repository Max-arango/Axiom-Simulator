import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

mkdirSync("/opt/cursor/artifacts", { recursive: true });

/**
 * P1 playback and thermal controls.
 * Play must keep advancing (the old handler scheduled one timeout and stopped),
 * and Pause / Reset time / Step must leave the frame where they put it.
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

function stepLabel(page: Page) {
  return page.getByTestId("thermal-step");
}

async function stepNumber(page: Page): Promise<number> {
  const text = await stepLabel(page).innerText();
  const match = /Step: (\d+)\//.exec(text);
  return match ? Number(match[1]) : 0;
}

test("play runs continuously and pause, reset, and step each hold the frame", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();
  await expect(stepLabel(page)).toHaveText(/Step: 1\//);

  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect.poll(() => stepNumber(page), { timeout: 5_000 }).toBeGreaterThanOrEqual(4);

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  const pausedAt = await stepLabel(page).innerText();
  expect(Number(/Step: (\d+)\//.exec(pausedAt)?.[1] ?? 0)).toBeGreaterThanOrEqual(4);
  await page.waitForTimeout(900);
  await expect(stepLabel(page)).toHaveText(pausedAt);

  await page.getByRole("button", { name: "Reset time" }).click();
  await expect(stepLabel(page)).toHaveText(/Step: 1\//);
  await page.waitForTimeout(900);
  await expect(stepLabel(page)).toHaveText(/Step: 1\//);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await page.getByRole("button", { name: "Step" }).click();
  await expect(stepLabel(page)).toHaveText(/Step: 2\//);
  await page.waitForTimeout(900);
  await expect(stepLabel(page)).toHaveText(/Step: 2\//);

  const isotherms = page.getByTitle("Isotherms");
  await isotherms.click();
  await expect(isotherms).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-p1-isotherms.png" });
  await isotherms.click();
  await expect(isotherms).toHaveAttribute("aria-pressed", "false");

  await page.getByLabel("Initial condition").selectOption("expression");
  const expression = page.getByTestId("thermal-expression");
  await expression.fill("exp(-(x^2+y^2)/2)");
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();
  await expect(page.getByText("Numerical instability")).toHaveCount(0);
  await expression.fill("1/0");
  await expect(page.getByText(/non-finite/)).toBeVisible();
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();

  const alpha = page.locator('label:has-text("α (diffusivity)")').locator("..").locator('input[type="number"]');
  await page.getByRole("radio", { name: "Copper" }).check();
  await expect(page.getByTestId("thermal-material-properties")).toContainText("k=401");
  await expect(page.getByTestId("thermal-material-properties")).toContainText("c=385");
  const copperAlpha = Number(await alpha.inputValue());
  expect(copperAlpha).toBeGreaterThan(0);
  expect(copperAlpha).toBeLessThan(1e-3);
  await expect(page.getByText(/\(stable\)/)).toBeVisible();
  await page.getByRole("radio", { name: "Lab" }).check();
  await expect(alpha).toHaveValue("0.5");

  await page.getByRole("radio", { name: "Adiabatic" }).check();
  await expect(page.getByTestId("thermal-invariants")).toContainText("maximum principle held");
  await expect(page.getByTestId("thermal-invariants")).toContainText("energy conserved");
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();

  await page.getByRole("radio", { name: "Dirichlet" }).check();
  await page.getByRole("radio", { name: "Center source" }).check();
  await expect(page.getByTestId("thermal-invariants")).toContainText("maximum principle held");
  await expect(page.getByTestId("thermal-invariants")).not.toContainText("energy conserved");
  await expect(page.getByTestId("thermal-canvas")).toBeVisible();
  await expect(page.getByText(/\(stable\)/)).toBeVisible();

  await page.getByTitle("Reset All").click();
  await expect(page.getByLabel("Initial condition")).toHaveValue("hot-center");
  await expect(alpha).toHaveValue("0.5");
  await expect(page.getByRole("radio", { name: "Lab" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "None" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Dirichlet" })).toBeChecked();
  await expect(stepLabel(page)).toHaveText(/Step: 1\//);
  await expect(page.getByTestId("thermal-invariants")).toHaveCount(0);

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
