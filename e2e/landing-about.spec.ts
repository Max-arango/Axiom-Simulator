import { expect, test, type Page } from "@playwright/test";

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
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

test("landing About section renders correctly, switches language, and has exact links", async ({ page }) => {
  const errors = trackErrors(page);

  await page.goto("/");
  await page.evaluate(() => window.localStorage.removeItem("axiom-lang"));
  await page.reload();

  await expect(page).toHaveTitle(/AXIOM/);
  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);

  const about = page.getByTestId("about-section");
  await about.scrollIntoViewIfNeeded();

  await expect(about.getByRole("heading", { level: 2 })).toContainText(/Who We Are/i);
  await expect(about.getByText("Maximiliano Arango Acosta").first()).toBeVisible();

  const githubLink = about.getByTestId("about-github");
  const linkedinLink = about.getByTestId("about-linkedin");
  await expect(githubLink).toHaveAttribute("href", "https://github.com/Max-arango");
  await expect(linkedinLink).toHaveAttribute("href", "https://www.linkedin.com/in/max-arango-acosta/");
  await expect(githubLink).toHaveAttribute("target", "_blank");
  await expect(githubLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(linkedinLink).toHaveAttribute("target", "_blank");
  await expect(linkedinLink).toHaveAttribute("rel", "noopener noreferrer");

  await expect(page.getByTestId("nav-about")).toHaveAttribute("href", "/#quienes-somos");

  await about.getByTestId("lang-es").click();
  await expect(about.getByRole("heading", { level: 2 })).toContainText(/¿Quiénes somos?/i);
  await expect(about.getByText("Maximiliano Arango Acosta").first()).toBeVisible();

  await about.getByTestId("lang-en").click();
  await expect(about.getByRole("heading", { level: 2 })).toContainText(/Who We Are/i);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByTestId("nav-about-mobile")).toBeVisible();
  await expect(page.getByTestId("nav-about-mobile")).toHaveAttribute("href", "/#quienes-somos");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.setViewportSize({ width: 1280, height: 800 });

  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  expect(unexpected(errors), unexpected(errors).join("\n")).toEqual([]);
});
