import { test, expect } from "@playwright/test";

test("questions section writes an email draft and marks questions sent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Client request text" })
    .fill("I need my wedding footage edited into a highlight reel with music.");
  await page.getByRole("button", { name: /Analyze Request/i }).click();
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });

  await page.getByRole("button", { name: "Questions", exact: true }).click();
  const email = page.getByTestId("question-email");
  await expect(email).toBeVisible();
  await email.getByLabel("Your name").fill("Asha");
  await email.getByLabel("Tone").selectOption("friendly");
  const draft = email.getByLabel("Email draft");
  await expect(draft).toHaveValue(/^Hello team,/);
  await expect(draft).toHaveValue(/video production/);
  await expect(draft).toHaveValue(/Asha/);

  await email.getByRole("button", { name: "Copy draft" }).click();
  await expect(email.getByRole("status")).toContainText("Draft copied");
  await expect(page.getByTestId("ask-next")).toContainText("Sent – waiting for answer");
  await expect(page.getByText("Received client answer")).toBeVisible();

});
