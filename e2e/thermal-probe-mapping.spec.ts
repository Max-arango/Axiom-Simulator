import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";

mkdirSync("/opt/cursor/artifacts", { recursive: true });

/**
 * Click a content-box fraction of the thermal canvas. The probe maps
 * offsetX/clientWidth, so the point has to be inside the content box,
 * not a fraction of the border box.
 */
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

test("thermal probe matches the node under the cursor, including the boundary flux", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/simulator/thermal");
  const preset = page.locator("select");
  await preset.selectOption("uniform");
  await expect(preset).toHaveValue("uniform");

  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  expect(box!.width).toBeGreaterThan(200);

  // Node 20 of 50 is at 20/49. floor(u*(n-1)) and round agree here, so the
  // y readout is the same either way; x is what discriminates.
  const yAtNode = 20 / 49;

  // Upper half of the cell between nodes 27 and 28. floor(u*49) returns 27
  // (x ≈ 0.51); the nearest node is 28 (x ≈ 0.71). Interior of the uniform
  // field is 1.
  await clickContent(page, canvas, 0.566, yAtNode);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toBeVisible();
  await expect(probe).toContainText("Position: (0.71, -0.92)");
  await expect(probe).toContainText("Temperature: 1.0000");

  // Last node owns u in [48.5/49, 1] ≈ [0.9898, 1]. Its Dirichlet value is 0.
  // The one-sided ∂T/∂x there is (3*0 - 4*1 + 1) / (2h) = -7.35, h = 10/49,
  // and Fourier's law with k = 1 gives q = -∇T.
  await clickContent(page, canvas, 0.996, yAtNode);
  await expect(probe).toContainText("Position: (5.00, -0.92)");
  await expect(probe).toContainText("Temperature: 0.0000");
  await expect(probe).toContainText("Gradient: (-7.3500, 0.0000)");
  await expect(probe).toContainText("Heat flux: (7.3500, 0.0000)");
  await expect(probe).toContainText("|∇T|: 7.3500");
  await expect(probe).toContainText("|q|: 7.3500");
  await expect(probe).not.toContainText("NaN");
  await page.screenshot({ path: "/opt/cursor/artifacts/thermal-probe-boundary.png" });

  const unexpected = errors.filter((line) => !/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(line) && !/Failed to load resource: the server responded with a status of 404/.test(line));
  expect(unexpected, unexpected.join("\n")).toEqual([]);
});
