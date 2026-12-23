import { expect, test, type Page } from "@playwright/test";

/** Stub WebGL so every canvas.getContext("webgl" | "webgl2" | "experimental-webgl") returns null. */
async function disableWebGL(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    function patched(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return Reflect.apply(original, this, [type, ...args]);
    }
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: patched, writable: true });
  });
}

test("landing / at 320x568 has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const widths = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(widths.doc).toBeLessThanOrEqual(320);
  expect(widths.body).toBeLessThanOrEqual(320);
});

test("web app manifest is served and linked", async ({ page, request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  const manifest: unknown = JSON.parse(await res.text());
  expect(manifest).toMatchObject({ short_name: "AXIOM", start_url: "/", display: "standalone" });
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
});

test("Game of Life canvas is full width on a 360px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/simulator/life");
  const canvas = page.locator('[data-testid="life-canvas-area"] canvas').first();
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(280);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(260);
});

for (const route of ["bloch", "fractal", "4d"]) {
  test(`/simulator/${route} controls do not crush the canvas on a 360px phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(`/simulator/${route}`);
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(280);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}

for (const route of ["bloch", "fractal", "4d", "topology"]) {
  test(`/simulator/${route} shows a fallback panel when WebGL is unavailable`, async ({ page }) => {
    await disableWebGL(page);
    await page.goto(`/simulator/${route}`);
    const fallback = page.getByTestId("webgl-fallback").first();
    await expect(fallback).toBeVisible();
    await expect(fallback).toHaveAttribute("data-webgl-status", "unavailable");
    await expect(fallback).toContainText("WebGL unavailable");
  });
}

for (const route of ["bloch", "fractal"]) {
  test(`/simulator/${route} shows a recovery notice on webglcontextlost`, async ({ page }) => {
    await page.goto(`/simulator/${route}`);
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(1000);
    await canvas.dispatchEvent("webglcontextlost");
    const fallback = page.getByTestId("webgl-fallback").first();
    await expect(fallback).toBeVisible();
    await expect(fallback).toHaveAttribute("data-webgl-status", "lost");
    await expect(fallback).toContainText("WebGL context lost");
    await expect(fallback.getByRole("button", { name: "Reload" })).toBeVisible();
  });
}

for (const route of ["topology", "fractal"]) {
  test(`/simulator/${route} requests preserveDrawingBuffer`, async ({ page }) => {
    await page.goto(`/simulator/${route}`);
    const canvas =
      route === "topology" ? page.getByTestId("topo-surface") : page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(1000);
    const attrs = await canvas.evaluate((c: HTMLCanvasElement) => {
      const gl = c.getContext("webgl");
      return gl ? gl.getContextAttributes() : null;
    });
    expect(attrs?.preserveDrawingBuffer).toBe(true);
  });
}

test("WorkspaceShell mobile panel stays inside viewport and scrolls at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/simulator/bloch");
  const panel = page.getByTestId("workspace-panel");
  await expect(panel).toBeVisible();
  const metrics = await page.evaluate(() => {
    const outer = document.querySelector('[data-testid="workspace-panel"]') as HTMLElement;
    const card = outer.firstElementChild as HTMLElement;
    const scroll = document.querySelector('[data-testid="workspace-panel-scroll"]') as HTMLElement;
    const o = outer.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    scroll.scrollTop = scroll.scrollHeight;
    return {
      viewportHeight: window.innerHeight,
      outerBottom: o.bottom,
      outerTop: o.top,
      cardBottom: c.bottom,
      cardTop: c.top,
      scrollClientHeight: scroll.clientHeight,
      scrollHeight: scroll.scrollHeight,
      scrollTop: scroll.scrollTop,
    };
  });
  expect(metrics.outerBottom).toBeLessThanOrEqual(metrics.viewportHeight);
  expect(metrics.cardBottom).toBeLessThanOrEqual(metrics.outerBottom + 1);
  expect(metrics.cardTop).toBeGreaterThanOrEqual(metrics.outerTop - 1);
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.scrollClientHeight);
  expect(metrics.scrollTop).toBeGreaterThan(0);
});

test("WorkspaceShell desktop panel stays within viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/simulator/bloch");
  const panel = page.getByTestId("workspace-panel");
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  if (!box) throw new Error("Workspace panel has no bounding box");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
});
