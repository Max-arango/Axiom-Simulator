import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * P0-08 flows the recovery spec does not exercise: surface switching, a
 * genus mismatch on screen, orbit, wireframe, and resolution changes with
 * picking afterwards. Thermal specs and e2e/p0-recovery.spec.ts are untouched.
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

const hud = (page: Page) => page.getByText(/drag to (rotate|pull)/);

const shapeSelect = (page: Page) =>
  page.getByRole("heading", { name: "Object" }).locator("..").locator("select");

const targetSelect = (page: Page) =>
  page.getByRole("heading", { name: /Isotopy visualization/ }).locator("..").locator("select");

async function invariantCell(page: Page, row: RegExp, column: 1 | 2) {
  const tr = page.getByRole("row", { name: row });
  await tr.scrollIntoViewIfNeeded();
  return tr.getByRole("cell").nth(column);
}

async function frame(page: Page, canvas: Locator) {
  return canvas.evaluate((c: HTMLCanvasElement) => {
    const gl = c.getContext("webgl");
    if (!gl || gl.isContextLost()) return null;
    const w = c.width;
    const h = c.height;
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const cols = 24;
    const rows = 16;
    const sig: number[] = [];
    let lit = 0;
    let lineish = 0;
    for (let i = 0; i < pixels.length; i += 16) {
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      if (g > 40 || r > 40 || b > 50) lit += 1;
      // Line shader is unlit (140, 191, 242). Solid teal keeps red under ~70.
      if (r > 100 && g > 160 && b > 190) lineish += 1;
    }
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        let sum = 0;
        let n = 0;
        const x0 = Math.floor((gx * w) / cols);
        const x1 = Math.floor(((gx + 1) * w) / cols);
        const y0 = Math.floor((gy * h) / rows);
        const y1 = Math.floor(((gy + 1) * h) / rows);
        for (let y = y0; y < y1; y += 3) {
          for (let x = x0; x < x1; x += 3) {
            const i = (y * w + x) * 4;
            sum += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0);
            n += 1;
          }
        }
        sig.push(n ? Math.round(sum / n) : 0);
      }
    }
    return { sig, lit, lineish, w, h };
  });
}

function sigDelta(a: number[], b: number[]): number {
  let changed = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (Math.abs(a[i]! - b[i]!) > 8) changed += 1;
  return changed;
}

async function setRange(locator: Locator, value: string) {
  await locator.evaluate((el, next) => {
    const input = el as HTMLInputElement;
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    proto?.set?.call(input, next);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}

async function clickForPick(page: Page, canvas: Locator, x: number, y: number): Promise<number | null> {
  const before = await canvas.getAttribute("data-pick-seq");
  await page.mouse.click(x, y);
  const started = Date.now();
  while (Date.now() - started < 400) {
    const seq = await canvas.getAttribute("data-pick-seq");
    if (seq !== before) return Number(await canvas.getAttribute("data-last-pick"));
    await page.waitForTimeout(20);
  }
  return null;
}

function visibleArea(box: { x: number; y: number; width: number; height: number }) {
  return {
    left: box.x + 360,
    right: box.x + box.width - 24,
    top: box.y + 72,
    bottom: box.y + box.height - 80,
  };
}

async function hitNear(
  page: Page,
  canvas: Locator,
  origin: { x: number; y: number },
  maxRadius: number,
) {
  const points: { x: number; y: number }[] = [origin];
  for (let radius = 8; radius <= maxRadius; radius += 8) {
    const steps = Math.max(8, Math.round((2 * Math.PI * radius) / 8));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      points.push({ x: origin.x + radius * Math.cos(a), y: origin.y + radius * Math.sin(a) });
    }
  }
  for (const point of points) {
    const index = await clickForPick(page, canvas, point.x, point.y);
    if (index !== null && index >= 0) return { index, point };
  }
  return null;
}

async function findHit(page: Page, canvas: Locator, box: { x: number; y: number; width: number; height: number }) {
  const area = visibleArea(box);
  const cx = (area.left + area.right) / 2;
  const cy = (area.top + area.bottom) / 2;
  const points: { x: number; y: number }[] = [];
  for (let radius = 20; radius <= 200; radius += 25) {
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = cx + radius * Math.cos(a);
      const y = cy + radius * Math.sin(a);
      if (x < area.left || x > area.right || y < area.top || y > area.bottom) continue;
      points.push({ x, y });
    }
  }
  for (const point of points) {
    const index = await clickForPick(page, canvas, point.x, point.y);
    if (index !== null && index >= 0) return { index, point };
  }
  return null;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/simulator/topology");
  await expect(page.getByRole("button", { name: "Geometric Topology" })).toBeVisible();
  await expect(page.getByText("✓ Homeomorphic")).toBeVisible();
  const canvas = page.getByTestId("topo-surface");
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await frame(page, canvas))?.lit ?? 0).toBeGreaterThan(100);
});

test("switching surfaces updates the mesh, the HUD, and both genus columns", async ({ page }) => {
  const errors = trackErrors(page);
  const canvas = page.getByTestId("topo-surface");
  const before = await frame(page, canvas);
  expect(before, "webgl frame").not.toBeNull();

  await expect(hud(page)).toContainText("Donut / torus");
  await expect(hud(page)).toContainText("Mug (handle)");
  await expect(hud(page)).toContainText("genus 1");
  await expect(hud(page)).toContainText("χ = 0");
  await expect(await invariantCell(page, /genus/, 1)).toHaveText("1");
  await expect(await invariantCell(page, /genus/, 2)).toHaveText("1");
  await expect(await invariantCell(page, /V \(vertices\)/, 1)).toHaveText("3600");

  await shapeSelect(page).selectOption("sphere");
  await expect(hud(page)).toContainText("Ball / sphere");
  await expect(hud(page)).toContainText("genus 0");
  await expect(hud(page)).toContainText("χ = 2");
  await expect(page.getByText("✗ Not homeomorphic")).toBeVisible();
  await expect(page.getByText(/different Euler characteristic/)).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toHaveCount(0);
  await expect(await invariantCell(page, /genus/, 1)).toHaveText("0");
  await expect(await invariantCell(page, /genus/, 2)).toHaveText("1");
  await expect(await invariantCell(page, /Euler/, 1)).toHaveText("2");
  await expect(await invariantCell(page, /Euler/, 2)).toHaveText("0");
  await expect(shapeSelect(page).locator("option:checked")).toHaveText(/genus 0/);

  const after = await frame(page, canvas);
  expect(after).not.toBeNull();
  expect(sigDelta(before!.sig, after!.sig)).toBeGreaterThan(8);
  expect(after!.lit).toBeGreaterThan(100);

  await shapeSelect(page).selectOption("torus");
  await expect(hud(page)).toContainText("Donut / torus");
  await expect(hud(page)).toContainText("genus 1");
  await expect(page.getByText("✓ Homeomorphic")).toBeVisible();

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("same-domain pair offers a morph; a genus mismatch is shown and is not a morph", async ({ page }) => {
  const errors = trackErrors(page);

  await page.getByRole("button", { name: "Cup ↔ Ball" }).click();
  await expect(shapeSelect(page)).toHaveValue("cup");
  await expect(targetSelect(page)).toHaveValue("sphere");
  await expect(page.getByText("✓ Homeomorphic")).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toBeVisible();
  await expect(hud(page)).toContainText("Cup (no handle)");
  await expect(hud(page)).toContainText("Ball / sphere");
  await expect(hud(page)).toContainText("genus 0");
  await expect(await invariantCell(page, /genus/, 1)).toHaveText("0");
  await expect(await invariantCell(page, /genus/, 2)).toHaveText("0");
  await expect(await invariantCell(page, /Euler/, 1)).toHaveText("2");
  await expect(await invariantCell(page, /Euler/, 2)).toHaveText("2");

  await targetSelect(page).selectOption("torus");
  await expect(page.getByText("✗ Not homeomorphic")).toBeVisible();
  await expect(page.getByText(/different Euler characteristic \(χ = 2 vs 0\)/)).toBeVisible();
  await expect(page.getByText("No morph is offered: no homeomorphism exists")).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toHaveCount(0);
  await expect(hud(page)).toContainText("genus 0");
  await expect(hud(page)).not.toContainText("Donut / torus");
  await expect(await invariantCell(page, /genus/, 1)).toHaveText("0");
  await expect(await invariantCell(page, /genus/, 2)).toHaveText("1");
  await expect(await invariantCell(page, /closed manifold/, 1)).toHaveText("yes");
  await expect(await invariantCell(page, /closed manifold/, 2)).toHaveText("yes");
  await expect(await invariantCell(page, /orientable/, 1)).toHaveText("yes");
  await expect(await invariantCell(page, /orientable/, 2)).toHaveText("yes");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("orbit mode rotates the mesh when the canvas is dragged", async ({ page }) => {
  const errors = trackErrors(page);
  const canvas = page.getByTestId("topo-surface");

  await page.getByRole("button", { name: "deform", exact: true }).click();
  await expect(hud(page)).toContainText("deform");
  await expect(hud(page)).toContainText("drag to pull");

  await page.getByRole("button", { name: "orbit", exact: true }).click();
  await expect(hud(page)).toContainText("orbit");
  await expect(hud(page)).toContainText("drag to rotate");
  await expect(canvas).toHaveCSS("cursor", "grab");

  const before = await frame(page, canvas);
  expect(before).not.toBeNull();
  const box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  const x = box!.x + box!.width * 0.72;
  const y = box!.y + box!.height * 0.48;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 240, y + 90, { steps: 15 });
  await page.mouse.up();

  const after = await frame(page, canvas);
  expect(after).not.toBeNull();
  expect(sigDelta(before!.sig, after!.sig), "orbit drag should change the rendered view").toBeGreaterThan(8);
  await expect(page.getByTestId("topo-pick-readout")).toHaveText("Pick: idle");
  await expect(hud(page)).toContainText("orbit");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("wireframe toggle draws the mesh edges", async ({ page }) => {
  const errors = trackErrors(page);
  const canvas = page.getByTestId("topo-surface");
  const wire = page.getByRole("button", { name: "Wireframe" });

  const off = await frame(page, canvas);
  expect(off).not.toBeNull();
  expect(off!.lineish).toBeLessThan(20);

  await wire.click();
  await expect(wire).toHaveClass(/text-vermilion-200/);
  await expect.poll(async () => (await frame(page, canvas))?.lineish ?? 0).toBeGreaterThan(100);

  await wire.click();
  await expect(wire).not.toHaveClass(/text-vermilion-200/);
  await expect.poll(async () => (await frame(page, canvas))?.lineish ?? 999).toBeLessThan(20);

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("resolution changes the mesh and picking still hits, including after a surface switch", async ({ page }) => {
  const errors = trackErrors(page);
  const canvas = page.getByTestId("topo-surface");
  const box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  const area = visibleArea(box!);
  const missPoint = { x: area.right - 6, y: area.top + 6 };

  await page.getByRole("button", { name: "deform", exact: true }).click();
  await expect(hud(page)).toContainText("drag to pull");

  const hit = await findHit(page, canvas, box!);
  expect(hit, "default torus should be pickable").not.toBeNull();
  expect(hit!.index).toBeGreaterThanOrEqual(0);
  expect(hit!.index).toBeLessThan(61 * 61);
  const miss = await clickForPick(page, canvas, missPoint.x, missPoint.y);
  expect(miss, "empty space should miss").toBe(-1);

  const slider = page.getByRole("slider", { name: "resolution" });
  await slider.scrollIntoViewIfNeeded();
  await setRange(slider, "16");
  await expect(slider).toHaveValue("16");
  await expect(await invariantCell(page, /V \(vertices\)/, 1)).toHaveText("256");
  await expect(await invariantCell(page, /V \(vertices\)/, 2)).toHaveText("256");
  await expect(await invariantCell(page, /genus/, 1)).toHaveText("1");
  await expect(await invariantCell(page, /Euler/, 1)).toHaveText("0");

  // A pixel that sat on a fine-grid vertex can land in the middle of a coarse
  // face, farther than the 14px threshold. That miss must not be a stale
  // high-resolution index.
  const reused = await clickForPick(page, canvas, hit!.point.x, hit!.point.y);
  expect(reused).not.toBeNull();
  if (reused! >= 0) expect(reused!).toBeLessThan(17 * 17);
  const hitAfterRes = reused! >= 0 ? { index: reused!, point: hit!.point } : await hitNear(page, canvas, hit!.point, 64);
  expect(hitAfterRes, "a vertex of the coarser mesh should still be pickable").not.toBeNull();
  expect(hitAfterRes!.index).toBeGreaterThanOrEqual(0);
  expect(hitAfterRes!.index).toBeLessThan(17 * 17);
  const missAfterRes = await clickForPick(page, canvas, missPoint.x, missPoint.y);
  expect(missAfterRes).toBe(-1);

  const beforeSphere = await frame(page, canvas);
  await shapeSelect(page).selectOption("sphere");
  await expect(hud(page)).toContainText("Ball / sphere");
  await expect(hud(page)).toContainText("genus 0");
  await expect(page.getByText("✗ Not homeomorphic")).toBeVisible();
  await expect.poll(async () => {
    const next = await frame(page, canvas);
    return next ? sigDelta(beforeSphere!.sig, next.sig) : 0;
  }).toBeGreaterThan(8);

  const sphereHit = await findHit(page, canvas, box!);
  expect(sphereHit, "sphere at the new resolution should be pickable").not.toBeNull();
  expect(sphereHit!.index).toBeGreaterThanOrEqual(0);
  expect(sphereHit!.index).toBeLessThan(17 * 17);
  const sphereMiss = await clickForPick(page, canvas, missPoint.x, missPoint.y);
  expect(sphereMiss).toBe(-1);
  const drawn = await frame(page, canvas);
  expect(drawn!.lit).toBeGreaterThan(100);

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
