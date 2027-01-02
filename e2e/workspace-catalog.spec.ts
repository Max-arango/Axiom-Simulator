import { expect, test } from "@playwright/test";

const WORKSPACE_NAMES = [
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

const EXTERNAL_LAB_NAMES = ["Ternary Lab", "Qutrit Lab", "Virtual CPU"] as const;
const LANDING_NAMES = [...WORKSPACE_NAMES, ...EXTERNAL_LAB_NAMES] as const;

test("landing and simulator home list all workspaces and public labs", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("#workspaces h3");
  await expect(cards).toHaveCount(LANDING_NAMES.length);
  await expect(cards).toHaveText([...LANDING_NAMES]);

  const thermalCard = page.locator("#workspaces a", { hasText: "Thermal Lab" });
  await thermalCard.scrollIntoViewIfNeeded();
  await thermalCard.click();
  await expect(page).toHaveURL(/\/simulator\/thermal$/);
  await expect(page.getByRole("heading", { name: "Simulation Parameters" })).toBeVisible();

  await page.goto("/simulator");
  await expect(page.getByRole("heading", { name: "What do you want to explore?" })).toBeVisible();
  const homeButtons = page.getByRole("button");
  await expect(homeButtons).toHaveCount(WORKSPACE_NAMES.length + 1);
  const quickCalc = page.getByTestId("sim-quick-calc");
  await expect(quickCalc.getByRole("button", { name: "Calculate" })).toHaveCount(1);
  const calcLink = page.getByRole("link", { name: /Axiom Calculator/ });
  await expect(calcLink).toHaveAttribute("href", "/calc");
  const labels = (await homeButtons.allTextContents())
    .map((label) => label.replace(/\s+/g, " ").trim())
    .filter((label) => label !== "Calculate");
  expect(labels).toHaveLength(WORKSPACE_NAMES.length);
  for (const name of WORKSPACE_NAMES) {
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
