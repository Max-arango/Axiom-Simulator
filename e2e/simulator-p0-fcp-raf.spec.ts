import { expect, test } from "@playwright/test";

test.describe("P0 /simulator SSR FCP & idle rAF pause", () => {
  test("SSR HTML for /simulator and /simulator/[workspace] contains meaningful shell markup before JS executes", async ({
    request,
  }) => {
    const homeRes = await request.get("/simulator");
    expect(homeRes.status()).toBe(200);
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain('data-ssr-shell="home"');
    expect(homeHtml).toContain("What do you want to explore?");
    expect(homeHtml).toContain("All workspaces");
    expect(homeHtml).toContain("AXIOM");

    const calcRes = await request.get("/simulator/calculator");
    expect(calcRes.status()).toBe(200);
    const calcHtml = await calcRes.text();
    expect(calcHtml).toContain('data-ssr-shell="calculator"');
    expect(calcHtml).toContain("Calculator");
    expect(calcHtml).toContain("Fractal Lab");
  });

  test("hydrates /simulator cleanly with zero hydration warnings or console errors", async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Standalone local server does not serve Vercel's /_vercel/ analytics scripts.
        if (!text.includes("404 (Not Found)")) consoleErrors.push(text);
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto("/simulator", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "What do you want to explore?" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Calculator/ })).toBeVisible();

    const allErrors = [...pageErrors, ...consoleErrors];
    const hydrationIssues = allErrors.filter((e) => /hydrat|mismatch|did not match/i.test(e));
    expect(hydrationIssues, `Hydration errors: ${hydrationIssues.join(" | ")}`).toEqual([]);
    expect(allErrors, `Console/page errors: ${allErrors.join(" | ")}`).toEqual([]);
  });

  test("idle rAF loops stay at 0/sec on /simulator home and /simulator/life when paused", async ({ page }) => {
    await page.addInitScript(() => {
      const origRaf = window.requestAnimationFrame.bind(window);
      const w = window as unknown as { __rafCount?: number };
      w.__rafCount = 0;
      window.requestAnimationFrame = (cb: FrameRequestCallback) => {
        w.__rafCount = (w.__rafCount ?? 0) + 1;
        return origRaf(cb);
      };
    });

    // 1. /simulator HomeView should schedule 0 idle rAF frames after mount settles
    await page.goto("/simulator", { waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: /Calculator/ })).toBeVisible();
    await page.waitForTimeout(300);
    const homeBefore = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.waitForTimeout(600);
    const homeAfter = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    expect(homeAfter - homeBefore, "HomeView should not spin idle rAF loops").toBe(0);

    // 2. /simulator/life (paused by default) should schedule 0 idle rAF frames after initial draw
    await page.goto("/simulator/life", { waitUntil: "networkidle" });
    await expect(page.locator("canvas").first()).toBeVisible();
    await page.waitForTimeout(350);
    const lifeBefore = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.waitForTimeout(600);
    const lifeAfter = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    expect(lifeAfter - lifeBefore, "Paused Game of Life should not spin idle rAF loops").toBe(0);
  });

  test("active rAF loop on /simulator/4d pauses when document becomes hidden and resumes when visible", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const origRaf = window.requestAnimationFrame.bind(window);
      let simulatedHidden = false;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (simulatedHidden ? "hidden" : "visible"),
      });
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => simulatedHidden,
      });
      const w = window as unknown as {
        __rafCount?: number;
        __setHidden?: (h: boolean) => void;
      };
      w.__rafCount = 0;
      w.__setHidden = (h: boolean) => {
        simulatedHidden = h;
        document.dispatchEvent(new Event("visibilitychange"));
      };
      window.requestAnimationFrame = (cb: FrameRequestCallback) => {
        w.__rafCount = (w.__rafCount ?? 0) + 1;
        return origRaf(cb);
      };
    });

    await page.goto("/simulator/4d", { waitUntil: "networkidle" });
    await expect(page.locator("canvas").first()).toBeVisible();

    // Ensure 4D animation is active while visible
    await page.waitForTimeout(250);
    const visStart = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.waitForTimeout(350);
    const visEnd = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    expect(visEnd - visStart, "4D tumble should animate while visible").toBeGreaterThan(2);

    // Hide document -> rAF must stop completely
    await page.evaluate(() => (window as unknown as { __setHidden: (h: boolean) => void }).__setHidden(true));
    await page.waitForTimeout(100);
    const hidStart = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.waitForTimeout(500);
    const hidEnd = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    expect(hidEnd - hidStart, "4D tumble rAF must pause while document is hidden").toBe(0);

    // Show document -> rAF must resume cleanly
    await page.evaluate(() => (window as unknown as { __setHidden: (h: boolean) => void }).__setHidden(false));
    const resStart = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    await page.waitForTimeout(350);
    const resEnd = await page.evaluate(() => (window as unknown as { __rafCount: number }).__rafCount);
    expect(resEnd - resStart, "4D tumble rAF must resume when document becomes visible").toBeGreaterThan(2);
  });

  test("measures low-end mobile FCP (360x640, 4x CPU throttle) on /simulator", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto("/simulator", { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "What do you want to explore?" })).toBeVisible();

    const metrics = await page.evaluate(() => {
      const fcpEntry = performance.getEntriesByName("first-contentful-paint")[0];
      const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      return {
        fcpMs: fcpEntry ? Math.round(fcpEntry.startTime) : -1,
        domContentLoadedMs: navEntry ? Math.round(navEntry.domContentLoadedEventEnd) : -1,
        loadMs: navEntry ? Math.round(navEntry.loadEventEnd) : -1,
      };
    });

    console.log(`[FCP_MEASUREMENT] /simulator 360x640 4xCPU => FCP=${metrics.fcpMs}ms DCL=${metrics.domContentLoadedMs}ms Load=${metrics.loadMs}ms`);
    expect(metrics.fcpMs).toBeGreaterThan(0);
    expect(metrics.fcpMs).toBeLessThan(1500);
    await context.close();
  });
});
