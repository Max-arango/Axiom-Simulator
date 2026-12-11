import { expect, test } from "@playwright/test";

const NAMES = [
  "Calculator",
  "Fractal Lab",
  "Bloch Sphere",
  "Quantum Lab",
  "4D",
  "Topology",
  "Dynamics",
  "Dynamics 3D",
  "Game of Life",
  "Inspector",
  "Notebook",
  "Docs",
  "Thermal Lab",
] as const;

test("landing and simulator home list all 13 workspaces", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("#workspaces h3");
  await expect(cards).toHaveCount(NAMES.length);
  await expect(cards).toHaveText([...NAMES]);

  const thermalCard = page.locator("#workspaces a", { hasText: "Thermal Lab" });
  await thermalCard.scrollIntoViewIfNeeded();
  await thermalCard.click();
  await expect(page).toHaveURL(/\/simulator\/thermal$/);
  await expect(page.getByRole("heading", { name: "Simulation Parameters" })).toBeVisible();

  await page.goto("/simulator");
  await expect(page.getByRole("heading", { name: "What do you want to explore?" })).toBeVisible();
  const homeButtons = page.getByRole("button");
  await expect(homeButtons).toHaveCount(NAMES.length);
  const labels = (await homeButtons.allTextContents()).map((label) => label.replace(/\s+/g, " ").trim());
  for (const name of NAMES) {
    const found = labels.some((label) =>
      name === "Dynamics"
        ? label.startsWith("Dynamics") && !label.startsWith("Dynamics 3D")
        : label.startsWith(name)
    );
    expect(found, `home grid missing ${name}; saw ${labels.join(" | ")}`).toBe(true);
  }

  await page.getByRole("button", { name: /Quantum Lab/ }).click();
  await expect(page).toHaveURL(/\/simulator\/quantum$/);
  await expect(page.getByRole("button", { name: "Quantum Lab" })).toBeVisible();

  await page.goto("/simulator");
  await page.getByRole("button", { name: /Dynamics 3D/ }).click();
  await expect(page).toHaveURL(/\/simulator\/dynamics-3d$/);
  await expect(page.getByRole("button", { name: "Dynamics 3D" })).toBeVisible();
});
