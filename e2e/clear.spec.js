import { test, expect } from "@playwright/test";

test("Clear resets the workspace to a fresh first visit", async ({ page }) => {
  await page.goto("/");
  const fresh = await page.locator("main").innerText();

  await page
    .getByRole("textbox", { name: "Client request text" })
    .fill("Build a website for my bakery with Home and Contact pages. Budget INR 30000. Launch by 30 June 2027.");
  await page.getByRole("button", { name: /Analyze Request/i }).click();
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });
  await expect(page.getByRole("button", { name: "Save Brief" })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Clear", exact: true }).click();

  await expect(page.getByRole("textbox", { name: "Client request text" })).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save Brief" })).toHaveCount(0);
  await expect(page.getByText("Complete", { exact: true })).toHaveCount(0);
  expect(await page.locator("main").innerText()).toBe(fresh);

  // Nothing comes back after a refresh.
  await page.reload();
  await expect(page.getByRole("button", { name: "Save Brief" })).toHaveCount(0);
});
