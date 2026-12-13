import { test, expect } from "@playwright/test";

test("questions section writes an email draft and marks questions sent", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Client request text" })
    .fill("I need my wedding footage edited into a highlight reel with music.");
  await page.getByRole("button", { name: /Analyze Request/i }).click();
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });

  // The Send brief button sits under Copy Top Questions in the Open Questions tab.
  await page.getByRole("tab", { name: /Open Questions/ }).click();
  await page.getByRole("button", { name: "Send brief", exact: true }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: "Send brief" })).toBeVisible();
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
  await expect(email.getByRole("link", { name: "Open in Gmail" })).toHaveAttribute("href", /mail\.google\.com.*su=/);
  await expect(page.getByTestId("sent-status")).toContainText("Sent – waiting for answer");
  await expect(page.getByText("Received client answer")).toBeVisible();

});
