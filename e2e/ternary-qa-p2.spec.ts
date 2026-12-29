import { expect, test, type Page } from "@playwright/test";

function encodeShare(data: unknown): string {
  const json = JSON.stringify({ v: 1, lab: "ternary", data });
  return "v1b." + Buffer.from(json, "utf8").toString("base64url");
}

const selfLoop = {
  system: "balanced",
  inputs: {},
  nodes: [
    { id: "g1", kind: "gate", gate: "NOT" },
    { id: "o1", kind: "output", label: "Y" },
  ],
  edges: [
    { from: "g1", to: "g1", port: 0 },
    { from: "g1", to: "o1", port: 0 },
  ],
};

async function setLang(page: Page, lang: "en" | "es") {
  await page.addInitScript((value) => {
    try {
      localStorage.setItem("axiom-lang", value);
    } catch {
      /* ignore */
    }
  }, lang);
}

for (const lang of ["en", "es"] as const) {
  test(`360x800 ${lang}: header stays compact and scrolls away`, async ({ page }) => {
    await setLang(page, lang);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/ternary");
    const header = page.getByTestId("ternary-header");
    await expect(header).toBeVisible();
    const box = await header.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(120);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(200);
    const after = await header.boundingBox();
    expect(after).not.toBeNull();
    expect(after!.y + after!.height).toBeLessThanOrEqual(1);
    const covered = await page.evaluate(() => {
      const el = document.elementFromPoint(180, 24);
      return el?.closest("[data-testid=ternary-header]") !== null;
    });
    expect(covered).toBe(false);
  });
}

test("Spanish mode translates Circuits and the other modules", async ({ page }) => {
  await setLang(page, "es");
  await page.goto("/ternary");
  await expect(page.getByTestId("ternary-workbench")).toHaveAttribute("lang", "es");
  await expect(page.getByText("Cablea un circuito ternario combinacional")).toBeVisible();
  await expect(page.getByText("Circuito válido y listo")).toBeVisible();
  await expect(page.getByText(/conexiones/)).toBeVisible();
  await expect(page.getByText("Conjunción acotada: mínimo de las entradas")).toBeVisible();

  const checks: Array<[string, string]> = [
    ["sequential", "Banco de trabajo secuencial"],
    ["waveform", "Forma de onda lógica"],
    ["gates", "Exploración de operadores"],
    ["truth-table", "Tabla de verdad"],
    ["converter", "Cada dígito es"],
    ["tryte", "Desglose de tryte"],
    ["arithmetic", "Traza paso a paso"],
    ["multi-trit", "Aritmética multi-trit"],
    ["research", "Investigación"],
  ];
  for (const [id, text] of checks) {
    await page.locator("#ternary-tab-" + id).click();
    await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
  }
});

test("empty circuit shows guidance and disables Run", async ({ page }) => {
  await page.goto("/ternary");
  for (let i = 0; i < 12; i++) {
    const del = page.locator('[data-testid^="ternary-node-"] button[title]').first();
    if ((await del.count()) === 0) break;
    await del.click({ force: true });
  }
  await expect(page.getByTestId("ternary-empty-circuit")).toBeVisible();
  await expect(page.getByTestId("ternary-circuit-status")).toContainText("Empty circuit");
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeDisabled();
  await expect(page.getByTestId("ternary-column-header").filter({ hasText: "t1" })).toHaveCount(0);
});

test("gate tooltip disappears when its gate is deleted", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/ternary");
  const gate = page.getByTestId("ternary-node-n3");
  await gate.hover();
  await expect(page.getByTestId("ternary-gate-tooltip")).toBeVisible();
  await gate.locator("button[title]").click({ force: true });
  await expect(page.getByTestId("ternary-gate-tooltip")).toHaveCount(0);
});

test("share links with no data or bad payloads show a readable error", async ({ page }) => {
  await page.goto("/ternary#s=");
  const notice = page.getByTestId("ternary-share-notice");
  await expect(notice).toBeVisible();
  await expect(notice).not.toContainText("[{");
  await expect(notice).toContainText(/empty|vacío|share/i);

  await page.goto("about:blank");
  await page.goto("/ternary#s=" + encodeShare([1, 2, 3]));
  await expect(page.getByTestId("ternary-share-notice")).toBeVisible();
  await expect(page.getByTestId("ternary-share-notice")).not.toContainText("expected");
  await expect(page.getByTestId("ternary-share-notice")).not.toContainText("[{");
});

test("cyclic share links load with a cycle warning", async ({ page }) => {
  await page.goto("/ternary#s=" + encodeShare({ version: 1, circuit: selfLoop }));
  const notice = page.getByTestId("ternary-share-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText(/cycle/i);
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeDisabled();
});

test("shift register and memory presets can be driven from input controls", async ({ page }) => {
  await page.goto("/ternary");
  await page.locator("#ternary-tab-sequential").click();
  await page.getByTestId("seq-preset-shift-register-3").click();
  const din = page.getByTestId("seq-input-din");
  await expect(din).toBeVisible();
  // balanced cycle: 0 -> +1
  await din.click();
  await expect(din).toHaveAttribute("data-value", "1");
  await page.getByTestId("seq-step").click();
  await expect(page.getByTestId("seq-registers")).toContainText("+1");

  await page.getByTestId("seq-preset-memory-demo").click();
  await expect(page.getByTestId("seq-input-we")).toBeVisible();
  const addr = page.getByTestId("seq-input-addr");
  // addr 0 -> +1, index trit+1 = 2
  await addr.click();
  await expect(addr).toHaveAttribute("data-value", "1");
  const d0 = page.getByTestId("seq-input-d0");
  await d0.click();
  await expect(d0).toHaveAttribute("data-value", "1");
  const we = page.getByTestId("seq-input-we");
  // memory preset starts WE at -1; cycle to 0 then +1
  await we.click();
  await we.click();
  await expect(we).toHaveAttribute("data-value", "1");
  await page.getByTestId("seq-step").click();
  await expect(page.getByTestId("seq-memory-row-2")).toContainText("+1");
});

test("changing an input trit updates outputs without pressing Run", async ({ page }) => {
  await page.goto("/ternary");
  const output = page.getByTestId("ternary-node-n5");
  const before = await output.innerText();
  await page.getByTestId("ternary-input-trit-n1").click();
  await expect(output).not.toHaveText(before);
  const text = await output.innerText();
  expect(text).not.toMatch(/·/);
});

test("shortcuts dialog is a modal", async ({ page }) => {
  await page.goto("/ternary");
  await page.getByTestId("shortcuts-trigger").click();
  await expect(page.getByTestId("shortcuts-panel")).toHaveAttribute("aria-modal", "true");
});
