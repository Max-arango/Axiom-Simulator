import { expect, test, type Locator, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";
mkdirSync(ARTIFACTS, { recursive: true });

const evidence: Record<string, unknown> = {};

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

/** Ignore noise that is not an application failure (missing favicon, analytics). */
function unexpected(errors: string[]): string[] {
  return errors.filter((line) => {
    if (/favicon|analytics|speed-insights|vercel|Download the React DevTools/i.test(line)) return false;
    if (/Failed to load resource: the server responded with a status of 404/.test(line)) return false;
    return true;
  });
}

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${ARTIFACTS}/${name}.png` });
}

test("app loads the landing page and the simulator home", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/AXIOM/);
  const open = page.locator("[data-cta='hero-simulator']");
  await expect(open).toBeVisible();
  await shot(page, "e2e-01-landing");

  await open.click();
  await expect(page).toHaveURL(/\/simulator\/?$/);
  await expect(page.getByRole("heading", { name: "What do you want to explore?" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Topology/ })).toBeVisible();
  await shot(page, "e2e-02-simulator-home");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("thermal workspace controls, reset, preset, and probe readout", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/thermal");
  await expect(page.getByRole("button", { name: "Thermal Lab" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Simulation Parameters" })).toBeVisible();
  await expect(page.getByText("α (diffusivity)")).toBeVisible();
  await expect(page.getByText(/rx\+ry:/)).toBeVisible();

  const canvas = page.getByTestId("thermal-canvas");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box, "thermal canvas has a layout box").toBeTruthy();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  const heat = await canvas.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext("2d");
    if (!ctx || c.width < 2 || c.height < 2) return { ok: false as const, w: c.width, h: c.height };
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let colored = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i] ?? 0;
      const b = data[i + 2] ?? 0;
      const a = data[i + 3] ?? 0;
      if (a > 0 && Math.abs(r - b) > 20) colored += 1;
    }
    return { ok: true as const, colored, w: c.width, h: c.height };
  });
  expect(heat.ok, "2d context").toBe(true);
  if (heat.ok) expect(heat.colored).toBeGreaterThan(50);
  evidence.thermalCanvas = heat;

  const alpha = page.locator('label:has-text("α (diffusivity)")').locator("..").locator('input[type="number"]');
  await expect(alpha).toHaveValue("0.5");
  await alpha.fill("0.25");
  await alpha.blur();
  await expect(alpha).toHaveValue("0.25");

  const preset = page.locator("select");
  await preset.selectOption("uniform");
  await expect(preset).toHaveValue("uniform");

  await page.getByTitle("Gradient mode").click();
  await expect(page.getByTitle("Gradient mode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTitle("Temperature mode")).toHaveAttribute("aria-pressed", "false");

  await expect(page.getByText(/Step: 1\//)).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  // Play keeps scheduling frames, so the label does not remain on step 2.
  await expect.poll(async () => {
    const text = await page.getByTestId("thermal-step").innerText();
    return Number(/Step: (\d+)\//.exec(text)?.[1] ?? 0);
  }).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Reset time" }).click();
  await expect(page.getByTestId("thermal-step")).toHaveText(/Step: 1\//);

  // Uniform interior is 1; this point is away from the Dirichlet boundary and the side panel.
  const uniform = await probeAt(page, canvas, 0.55, 0.38);
  expect(uniform.temperature).toBeGreaterThan(0.5);

  await page.getByTitle("Reset All").click();
  await expect(alpha).toHaveValue("0.5");
  await expect(preset).toHaveValue("hot-center");
  await expect(page.getByTitle("Temperature mode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Step: 1\//)).toBeVisible();

  const hotCenter = await probeAt(page, canvas, 0.55, 0.38);
  const edgeOfField = await probeAt(page, canvas, 0.78, 0.28);
  expect(hotCenter.temperature).toBeGreaterThan(0);
  expect(hotCenter.temperature).toBeLessThan(uniform.temperature);
  expect(hotCenter.temperature).not.toBeCloseTo(edgeOfField.temperature, 3);
  evidence.thermalProbe = { uniform, hotCenter, edgeOfField };

  await shot(page, "e2e-03-thermal-probe");
  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test("topology workspace renders, validates finite spaces, and picks vertices", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/simulator/topology");
  await expect(page.getByRole("button", { name: "Topology", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Geometric Topology" })).toBeVisible();
  await expect(page.getByText("Invariants (computed from mesh)")).toBeVisible();
  await expect(page.getByText("✓ Homeomorphic")).toBeVisible();
  await expect(page.getByRole("button", { name: "▶ Morph" })).toBeVisible();

  const canvas = page.getByTestId("topo-surface");
  await expect(canvas).toBeVisible();
  await expect(page.getByTestId("topo-pick-readout")).toHaveText("Pick: idle");

  // Let the mesh upload and the first draw finish.
  await page.waitForTimeout(400);
  const gl = await canvas.evaluate((c: HTMLCanvasElement) => {
    const context = c.getContext("webgl");
    if (!context || context.isContextLost()) return { ok: false as const, reason: "no webgl context", w: c.width, h: c.height };
    const w = c.width;
    const h = c.height;
    const pixels = new Uint8Array(w * h * 4);
    context.readPixels(0, 0, w, h, context.RGBA, context.UNSIGNED_BYTE, pixels);
    let lit = 0;
    let samples = 0;
    for (let i = 0; i < pixels.length; i += 16) {
      samples += 1;
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      // Clear color is ~(5, 8, 13). The lit torus is teal, well above that.
      if (g > 40 || r > 40 || b > 50) lit += 1;
    }
    const debug = context.getExtension("WEBGL_debug_renderer_info");
    return {
      ok: true as const,
      lit,
      samples,
      w,
      h,
      renderer: String(context.getParameter(context.RENDERER)),
      vendor: String(context.getParameter(context.VENDOR)),
      version: String(context.getParameter(context.VERSION)),
      unmaskedRenderer: debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : null,
      unmaskedVendor: debug ? String(context.getParameter(debug.UNMASKED_VENDOR_WEBGL)) : null,
    };
  });
  expect(gl.ok, JSON.stringify(gl)).toBe(true);
  if (gl.ok) {
    expect(gl.w).toBeGreaterThan(100);
    expect(gl.h).toBeGreaterThan(100);
    expect(gl.lit).toBeGreaterThan(100);
  }
  evidence.webgl = gl;
  await shot(page, "e2e-04-topology-geometric");

  await page.getByRole("button", { name: "deform", exact: true }).click();
  await expect(page.getByText("drag to pull")).toBeVisible();

  const box = await canvas.boundingBox();
  expect(box).toBeTruthy();
  const picks = await scanPicks(page, canvas, box!);
  expect(picks.hit, `no vertex picked; samples=${JSON.stringify(picks.samples.slice(0, 12))}`).not.toBeNull();
  expect(picks.hit!).toBeGreaterThanOrEqual(0);
  expect(picks.miss, "a click away from the mesh should miss").toBe(true);
  await expect(page.getByTestId("topo-pick-readout")).toContainText(/Pick: (vertex \d+|no vertex)/);
  evidence.picking = { hit: picks.hit, miss: picks.miss, attempts: picks.samples.length };

  if (picks.hitPoint) {
    await page.mouse.move(picks.hitPoint.x, picks.hitPoint.y);
    await page.mouse.down();
    await page.mouse.move(picks.hitPoint.x, picks.hitPoint.y - 50);
    await page.mouse.up();
  }
  await shot(page, "e2e-05-topology-pick");

  await page.getByRole("button", { name: "Abstract Topology" }).click();
  await expect(page.getByText("Abstract Topology mode")).toBeVisible();
  await expect(page.getByLabel("Finite topology scenario JSON")).toBeVisible();

  await expect(page.getByText("✗ Not a homeomorphism")).toBeVisible();
  await expect(page.getByText("Topology of X").locator("..")).toContainText("yes");

  await page.getByRole("button", { name: "Invalid topology (open outside X)" }).click();
  await expect(page.getByText("Topology of X").locator("..")).toContainText("no");

  await page.getByRole("button", { name: "Homeomorphism (discrete rename)" }).click();
  await expect(page.getByText("✓ Homeomorphism")).toBeVisible();
  await expect(page.getByText("bijective:")).toBeVisible();
  await shot(page, "e2e-06-topology-finite-space");

  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});

test.afterAll(() => {
  writeFileSync(`${ARTIFACTS}/e2e-evidence.json`, JSON.stringify(evidence, null, 2));
});

async function probeAt(page: Page, canvas: Locator, rx: number, ry: number) {
  const box = await canvas.boundingBox();
  if (!box) throw new Error("thermal canvas has no box");
  await page.mouse.click(box.x + box.width * rx, box.y + box.height * ry);
  const probe = page.getByTestId("thermal-probe");
  await expect(probe).toBeVisible();
  const text = await probe.innerText();
  const temp = text.match(/Temperature: (-?\d+\.\d{4})/);
  const grad = text.match(/Gradient: \(([-+\d.eE]+), ([-+\d.eE]+)\)/);
  const flux = text.match(/Heat flux: \(([-+\d.eE]+), ([-+\d.eE]+)\)/);
  const mag = text.match(/\|∇T\|: (-?\d+\.\d{4})/);
  expect(temp, text).toBeTruthy();
  expect(grad, text).toBeTruthy();
  expect(flux, text).toBeTruthy();
  expect(mag, text).toBeTruthy();
  const temperature = Number(temp![1]);
  const numbers = [temperature, Number(grad![1]), Number(grad![2]), Number(flux![1]), Number(flux![2]), Number(mag![1])];
  for (const n of numbers) expect(Number.isFinite(n), text).toBe(true);
  expect(text).not.toContain("NaN");
  return { temperature, text, rx, ry };
}

async function scanPicks(page: Page, canvas: Locator, box: { x: number; y: number; width: number; height: number }) {
  const samples: { x: number; y: number; index: number | null }[] = [];
  let hit: number | null = null;
  let hitPoint: { x: number; y: number } | null = null;
  let miss = false;

  const visibleLeft = box.x + 360;
  const visibleRight = box.x + box.width - 24;
  const visibleTop = box.y + 88;
  const visibleBottom = box.y + box.height - 70;

  const points: { x: number; y: number }[] = [
    { x: visibleRight - 8, y: visibleTop + 8 },
    { x: visibleRight - 8, y: visibleBottom - 8 },
    { x: visibleLeft + 8, y: visibleTop + 8 },
  ];
  const cx = (visibleLeft + visibleRight) / 2;
  const cy = (visibleTop + visibleBottom) / 2;
  // Ring samples: the default torus has a hole at the canvas center, so the
  // tube sits off-center. 10px is inside the 14px pick threshold.
  for (let radius = 40; radius <= 220; radius += 20) {
    const steps = Math.max(8, Math.round((2 * Math.PI * radius) / 10));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = cx + radius * Math.cos(a);
      const y = cy + radius * Math.sin(a);
      if (x < visibleLeft || x > visibleRight || y < visibleTop || y > visibleBottom) continue;
      points.push({ x, y });
    }
  }

  for (const point of points) {
    if (hit !== null && miss) break;
    const index = await clickForPick(page, canvas, point.x, point.y);
    samples.push({ x: Math.round(point.x), y: Math.round(point.y), index });
    if (index === null) continue;
    if (index >= 0 && hit === null) {
      hit = index;
      hitPoint = point;
    }
    if (index < 0) miss = true;
  }
  return { hit, hitPoint, miss, samples };
}

async function clickForPick(page: Page, canvas: Locator, x: number, y: number): Promise<number | null> {
  const before = await canvas.getAttribute("data-pick-seq");
  await page.mouse.click(x, y);
  const started = Date.now();
  while (Date.now() - started < 250) {
    const seq = await canvas.getAttribute("data-pick-seq");
    if (seq !== before) return Number(await canvas.getAttribute("data-last-pick"));
    await page.waitForTimeout(20);
  }
  return null;
}
