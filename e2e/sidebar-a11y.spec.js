import { test, expect } from "@playwright/test";

const ITEMS = ["Analyze", "Briefs", "Client Reply Tracking", "Examples", "Learn"];

test("sidebar items are named buttons with a current-page state", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  for (const name of ITEMS) {
    await expect(nav.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("button", { name: "Analyze", exact: true })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("button", { name: "Briefs", exact: true }).click();
  await expect(nav.getByRole("button", { name: "Briefs", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("button", { name: "Analyze", exact: true })).not.toHaveAttribute("aria-current", "page");

  // Collapsed sidebar keeps the names.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  for (const name of ITEMS) {
    await expect(nav.getByRole("button", { name, exact: true })).toBeVisible();
  }
});
