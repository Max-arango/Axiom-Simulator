import { expect, test, type Page } from "@playwright/test";

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push("pageerror: " + error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.location().url.includes("/_vercel/")) {
      errors.push("console: " + msg.text());
    }
  });
  return errors;
}

async function openPhases(page: Page) {
  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();
}

async function canvasSignature(page: Page): Promise<string> {
  return page.getByTestId("qutrit-3d-canvas").evaluate((element) => (element as HTMLCanvasElement).toDataURL());
}

async function nonBackgroundPixels(page: Page): Promise<number> {
  return page.getByTestId("qutrit-3d-canvas").evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 20) count++;
    return count;
  });
}

test("3D qutrit viewer renders, switches models, orbits and stays clean", async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openPhases(page);
  await page.getByTestId("qutrit-preset-equal-superposition").click();
  await page.getByRole("tab", { name: "Phases" }).click();
  const section = page.getByTestId("qutrit-3d-section");
  await expect(section).toBeVisible();
  const canvas = page.getByTestId("qutrit-3d-canvas");
  await expect(canvas).toHaveAttribute("data-model", "majorana");
  await expect(canvas).toHaveAttribute("data-rendered", "true");
  expect(await nonBackgroundPixels(page)).toBeGreaterThan(2000);
  await expect(page.getByTestId("qutrit-3d-stars-badge")).toContainText("Pure");

  const before = await canvasSignature(page);
  await page.getByTestId("qutrit-3d-model-omega3").click();
  await expect(canvas).toHaveAttribute("data-model", "omega3");
  await expect(page.getByTestId("qutrit-3d-residual")).toBeVisible();
  await page.getByTestId("qutrit-3d-section-128").click();
  await expect(canvas).toHaveAttribute("data-section", "128");
  const cone = await canvasSignature(page);
  await page.getByTestId("qutrit-3d-section-381").click();
  await expect(canvas).toHaveAttribute("data-section", "381");
  await expect.poll(() => canvasSignature(page)).not.toBe(cone);
  await page.getByTestId("qutrit-3d-section-146").click();
  await page.getByTestId("qutrit-3d-section-123").click();
  await page.getByTestId("qutrit-3d-slice-half").click();
  await expect(page.getByTestId("qutrit-3d-slice-half")).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("qutrit-3d-model-ellipsoid").click();
  await expect(canvas).toHaveAttribute("data-model", "ellipsoid");
  await expect(page.getByTestId("qutrit-3d-polarization")).toBeVisible();
  expect(await nonBackgroundPixels(page)).toBeGreaterThan(2000);
  expect(await canvasSignature(page)).not.toBe(before);

  // Drag to orbit changes the rendered view.
  await page.getByTestId("qutrit-3d-model-majorana").click();
  await canvas.scrollIntoViewIfNeeded();
  const sig = await canvasSignature(page);
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 30, { steps: 8 });
    await page.mouse.up();
  }
  await expect.poll(() => canvasSignature(page)).not.toBe(sig);
  await page.getByTestId("qutrit-3d-reset").click();
  await canvas.dblclick();

  // Spanish labels.
  await page.getByTestId("qutrit-lang-toggle").click();
  await page.getByRole("tab", { name: "Fases" }).click();
  await expect(page.getByTestId("qutrit-3d-model-ellipsoid")).toContainText("Elipsoide de polarización");
  await expect(page.getByTestId("qutrit-3d-reset")).toContainText("Reiniciar vista");
  expect(errors).toEqual([]);
});

test("3D viewer selects q0/q1/q2 on GHZ3 and shows the mixed-state badge", async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openPhases(page);
  await page.getByRole("group", { name: "Qutrit count" }).getByRole("button", { name: "3-Qutrit" }).click();
  await page.getByTestId("qutrit-preset-ghz3").click();
  await page.getByRole("tab", { name: "Phases" }).click();
  await expect(page.getByTestId("qutrit-3d-section")).toBeVisible();
  for (const q of [0, 1, 2]) {
    await page.getByTestId("qutrit-3d-qutrit-" + q).click();
    await expect(page.getByTestId("qutrit-3d-qutrit-" + q)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("qutrit-3d-stars-badge")).toContainText("Mixed state");
  }
  await expect(page.getByTestId("phase-local-q0")).toContainText("q₀");
  await expect(page.getByTestId("phase-local-q2")).toContainText("q₂");
  expect(await nonBackgroundPixels(page)).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});

test("3D viewer fits a 360px mobile viewport without horizontal overflow", async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await openPhases(page);
  await page.getByRole("tab", { name: "Phases" }).click();
  await expect(page.getByTestId("qutrit-3d-canvas")).toBeVisible();
  for (const model of ["omega3", "ellipsoid", "majorana"]) {
    await page.getByTestId("qutrit-3d-model-" + model).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
  const box = await page.getByTestId("qutrit-3d-canvas").boundingBox();
  expect(box?.height ?? 0).toBeLessThanOrEqual(300);
  expect(errors).toEqual([]);
});
