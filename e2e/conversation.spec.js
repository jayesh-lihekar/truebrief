import { test, expect } from "@playwright/test";

test("conversation loop: reply, accept, next questions update (any industry)", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Client request text" })
    .fill("I need my wedding footage edited into a highlight reel with music. Deliver in 4K MP4.");
  await page.getByRole("button", { name: /Analyze Request/i }).click();
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });

  await page.getByRole("button", { name: "Questions", exact: true }).click();
  const askNext = page.getByTestId("ask-next");
  await expect(askNext.getByRole("listitem")).toHaveCount(3);
  // Video words, not website words.
  await expect(askNext).not.toContainText(/website|page/i);

  // One reply that answers two questions at once.
  await page.locator("#client-reply").fill("The deadline is 10 January 2027 and the budget is INR 15000.");
  await page.getByRole("button", { name: "Process client reply" }).click();
  await expect(page.getByText("Reply saved as pending confirmation.")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Accept reply" }).click();
  await expect(page.getByText("Reply accepted. Analysis updated.")).toBeVisible({ timeout: 30000 });

  // Both answered fields leave the question list.
  await expect(askNext).not.toContainText(/deadline|budget/i);
  await expect(askNext.getByRole("listitem").first()).toBeVisible();
});
