import { expect, test, type Page } from "@playwright/test";

async function openLab(page: Page) {
  await page.goto("/qutrit");
  await expect(page.getByTestId("qutrit-workbench")).toBeVisible();
}

async function shareUrlOfCurrentCircuit(page: Page, context: import("@playwright/test").BrowserContext) {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("qutrit-share").click();
  let url = "";
  try {
    url = await page.evaluate(() => navigator.clipboard.readText());
  } catch {
    url = "";
  }
  if (!url.includes("#s=")) {
    url = await page.getByTestId("qutrit-share-url").inputValue();
  }
  expect(url).toContain("#s=v1b.");
  return url;
}

function bigCircuit(steps: number) {
  return JSON.stringify({
    schemaVersion: 1,
    name: "Big",
    initial: 0,
    steps: Array.from({ length: steps }, () => ({ kind: "single", gate: "H3", target: 0 })),
  });
}

test("qutrit P2: same-tab #s= link loads the shared circuit without reload", async ({ page, context }) => {
  await openLab(page);
  await page.getByTestId("qutrit-preset-ghz3").click();
  const shareUrl = await shareUrlOfCurrentCircuit(page, context);
  const sharedDepth = await page.getByTestId("qutrit-depth").textContent();

  // Edit locally, then follow the shared link in the same tab.
  await page.getByTestId("qutrit-preset-equal-superposition").click();
  await expect(page.getByTestId("qutrit-depth")).not.toHaveText(sharedDepth ?? "");
  await page.evaluate(() => {
    (window as unknown as { __sameTab?: boolean }).__sameTab = true;
  });
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, new URL(shareUrl).hash);

  await expect(page.getByTestId("qutrit-share-notice")).toContainText("Shared circuit loaded");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(sharedDepth ?? "");
  expect(await page.evaluate(() => (window as unknown as { __sameTab?: boolean }).__sameTab)).toBe(true);

  await page.evaluate(() => {
    window.location.hash = "#s=v1b.@@@";
  });
  await expect(page.getByTestId("qutrit-share-notice")).toHaveAttribute("data-status", "error");
});

test("qutrit P2: oversized imports are rejected and keep the current circuit", async ({ page }) => {
  await openLab(page);
  await page.getByTestId("qutrit-preset-ghz3").click();
  const depth = await page.getByTestId("qutrit-depth").textContent();

  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "huge.json",
    mimeType: "application/json",
    buffer: Buffer.from(bigCircuit(513)),
  });
  await expect(page.getByTestId("qutrit-error")).toContainText("maximum is 512");
  await expect(page.getByTestId("qutrit-error")).toContainText("current circuit was kept");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(depth ?? "");

  // 20k steps is ~800 KB, so the file-size guard rejects it before reading.
  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "20k.json",
    mimeType: "application/json",
    buffer: Buffer.from(bigCircuit(20000)),
  });
  await expect(page.getByTestId("qutrit-error")).toContainText("File too large");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(depth ?? "");

  const padding = " ".repeat(300 * 1024);
  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "large-file.json",
    mimeType: "application/json",
    buffer: Buffer.from(bigCircuit(3) + padding),
  });
  await expect(page.getByTestId("qutrit-error")).toContainText("File too large");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(depth ?? "");

  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{ not json"),
  });
  await expect(page.getByTestId("qutrit-error")).toContainText("not valid JSON");
  await expect(page.getByTestId("qutrit-error")).not.toContainText("Unexpected");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(depth ?? "");

  await page.getByTestId("qutrit-import-input").setInputFiles({
    name: "ok.json",
    mimeType: "application/json",
    buffer: Buffer.from(bigCircuit(512)),
  });
  await expect(page.getByTestId("qutrit-depth")).toHaveText("512");
});

test("qutrit P2: sliders expose accessible names and value text", async ({ page }) => {
  await openLab(page);
  await page.getByTestId("qutrit-preset-ghz3").click();
  const angle = page.getByTestId("qutrit-angle");
  await expect(angle).toHaveAttribute("aria-label", "Angle θ / φ");
  await expect(angle).toHaveAttribute("aria-valuetext", /rad/);
  const scrubber = page.getByTestId("qutrit-scrubber");
  await expect(scrubber).toHaveAttribute("aria-label", "Circuit step");
  await expect(scrubber).toHaveAttribute("aria-valuetext", /^Step \d+ of \d+$/);
  await page.getByTestId("qutrit-lang-toggle").click();
  await expect(angle).toHaveAttribute("aria-label", "Ángulo θ / φ");
  await expect(scrubber).toHaveAttribute("aria-label", "Paso del circuito");
  await expect(scrubber).toHaveAttribute("aria-valuetext", /^Paso \d+ de \d+$/);
});

test("qutrit P2: Spanish metric labels and preset names", async ({ page }) => {
  await openLab(page);
  await page.getByTestId("qutrit-lang-toggle").click();
  const metrics = page.getByTestId("qutrit-metrics");
  await expect(metrics).toContainText("Dimensión");
  await expect(metrics).toContainText("Pureza");
  await expect(metrics).toContainText("Entropía S");
  await expect(metrics).toContainText("Profundidad del circuito");
  await expect(metrics).not.toContainText("Circuit Depth");
  await expect(page.getByTestId("qutrit-preset-ghz3")).toContainText("Estado GHZ de 3 qutrits");
});

test("qutrit P2: 360px has no horizontal overflow and a visible theme toggle", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page);
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(overflow.doc).toBeLessThanOrEqual(360);
  expect(overflow.body).toBeLessThanOrEqual(360);
  const toggle = page.getByTestId("qutrit-theme-toggle");
  await expect(toggle).toBeVisible();
  const box = await toggle.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(40);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
  const icon = await toggle.locator("svg").boundingBox();
  expect(icon?.width ?? 0).toBeGreaterThanOrEqual(12);
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light theme");
});

test("qutrit P2: 3D viewer rotates with arrow keys and shows a fallback without canvas", async ({ page }) => {
  await openLab(page);
  await page.getByRole("tab", { name: "Phases" }).click();
  const canvas = page.getByTestId("qutrit-3d-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("tabindex", "0");
  await canvas.focus();
  const before = await canvas.screenshot();
  const depth = await page.getByTestId("qutrit-depth").textContent();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  // Arrow keys on the focused canvas must not move the circuit playhead.
  await expect(page.getByTestId("qutrit-scrubber")).toHaveAttribute("aria-valuetext", /^Step \d+ of \d+$/);
  expect(depth).not.toBeNull();

  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "2d" && this.dataset.testid === "qutrit-3d-canvas") return null;
      return (original as (...a: unknown[]) => unknown).call(this, type, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.reload();
  await page.getByRole("tab", { name: "Phases" }).click();
  await expect(page.getByTestId("qutrit-3d-no-context")).toContainText("3D view unavailable");
});

test("qutrit P2: mobile undo/redo icons and bilingual share notices", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page);
  await expect(page.getByTestId("qutrit-undo")).toHaveAttribute("aria-label", "Undo");
  await expect(page.getByTestId("qutrit-redo")).toHaveAttribute("aria-label", "Redo");
  for (const id of ["qutrit-undo", "qutrit-redo"]) {
    const icon = await page.getByTestId(id).locator("svg").boundingBox();
    expect(icon?.width ?? 0).toBeGreaterThanOrEqual(12);
    expect(icon?.height ?? 0).toBeGreaterThanOrEqual(12);
  }
  await page.getByTestId("qutrit-preset-ghz3").click();
  const shareUrl = await shareUrlOfCurrentCircuit(page, context);
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, new URL(shareUrl).hash);
  const notice = page.getByTestId("qutrit-share-notice");
  await expect(notice).toHaveText("Shared circuit loaded");
  await page.getByTestId("qutrit-share").click();
  await expect(page.getByTestId("qutrit-share-status")).toHaveText("Link copied");

  await page.getByTestId("qutrit-lang-toggle").click();
  await expect(notice).toHaveText("Circuito compartido cargado");
  await expect(page.getByTestId("qutrit-share-status")).toHaveText("Enlace copiado");

  await page.evaluate(() => {
    window.location.hash = "#s=v1b.@@@";
  });
  await expect(notice).toHaveText("Enlace compartido no válido: el enlace está incompleto o dañado.");
  await page.getByTestId("qutrit-lang-toggle").click();
  await expect(notice).toContainText("Invalid share link:");
});

test("labs: document language follows the selected language", async ({ page }) => {
  for (const lab of ["ternary", "qutrit", "cpu"]) {
    await page.goto("/" + lab);
    const toggle = page.getByTestId(lab + "-lang-toggle");
    await toggle.waitFor({ state: "visible" });
    await page.evaluate(() => window.localStorage.removeItem("axiom-lang"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.goto("/changelog");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  }
});

test("qutrit re-QA: invalid same-tab #s= keeps the circuit; P1 docs render without KaTeX errors", async ({ page, context }) => {
  await openLab(page);
  await page.getByTestId("qutrit-preset-ghz3").click();
  const shareUrl = await shareUrlOfCurrentCircuit(page, context);
  const sharedDepth = await page.getByTestId("qutrit-depth").textContent();
  await page.getByTestId("qutrit-preset-equal-superposition").click();
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, new URL(shareUrl).hash);
  await expect(page.getByTestId("qutrit-share-notice")).toContainText("Shared circuit loaded");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(sharedDepth ?? "");
  const stepsBefore = await page.getByTestId("qutrit-step").count();
  expect(stepsBefore).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.location.hash = "#s=v1b.@@@";
  });
  await expect(page.getByTestId("qutrit-share-notice")).toHaveAttribute("data-status", "error");
  await expect(page.getByTestId("qutrit-depth")).toHaveText(sharedDepth ?? "");
  expect(await page.getByTestId("qutrit-step").count()).toBe(stepsBefore);

  await page.locator("#qutrit-tab-docs").click();
  await page.getByTestId("gate-docs-item-P1").click();
  await expect(page.getByTestId("gate-docs-summary")).toBeVisible();
  await expect(page.getByTestId("gate-docs-detail").locator(".katex-error")).toHaveCount(0);
  await expect(page.getByTestId("gate-docs-summary").locator(".katex")).not.toHaveCount(0);
  await page.getByTestId("gate-docs-item-P2").click();
  await expect(page.getByTestId("gate-docs-detail").locator(".katex-error")).toHaveCount(0);
});
