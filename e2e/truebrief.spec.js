import { test, expect } from "@playwright/test";

const TEST_BRIEF = [
  "Please build a website for Green Plate Restaurant.",
  "Required pages are Home, Menu, About Us, and Contact.",
  "Use a green and cream design.",
  "The target launch date is 30 June 2027.",
  "The restaurant owner will provide the logo and food photographs.",
  "Customers should be able to contact the restaurant by phone and WhatsApp.",
].join(" ");

async function analyzeTestBrief(page) {
  await page.goto("/");

  const requestInput = page.getByRole("textbox", {
    name: "Client request text",
  });

  await requestInput.fill(TEST_BRIEF);

  await page.getByRole("button", {
    name: /Analyze Request/i,
  }).click();

  // The current UI labels the completed analysis panel "Project Brief".
  await expect(
    page.getByRole("heading", { name: "Project Brief", exact: true })
  ).toBeVisible({ timeout: 60000 });
}

async function openClientReplyTracking(page) {
  const navigationItem = page.getByRole("button", {
    name: "Client Reply Tracking",
  });
  await expect(navigationItem).toBeVisible();
  await navigationItem.click();

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Client Reply Tracking",
      exact: true,
    })
  ).toBeVisible();
}

test.describe("TrueBrief browser E2E", () => {
  test("analyzes a brief, filters all statuses and navigates to evidence", async ({ page }) => {
    await analyzeTestBrief(page);

    const statuses = [
      "Confirmed",
      "Unclear",
      "Missing",
      "Conflicting",
    ];

    for (const status of statuses) {
      const card = page.getByRole("button", {
        name: new RegExp(`^${status}:`),
      });

      await expect(card).toBeVisible();
      await card.click();

      await expect(
        page.getByRole("tab", { name: "Requirements" })
      ).toHaveAttribute("aria-selected", "true");

      // Summary cards expose their count through an accessible label.
      const accessibleLabel = await card.getAttribute("aria-label");
      const countMatch = accessibleLabel?.match(
        new RegExp(`^${status}:\\s*(\\d+)`)
      );
      expect(countMatch).toBeTruthy();
      const count = Number(countMatch[1]);

      await expect(page.locator('p[role="status"]')).toHaveText(
        `Showing ${count} ${status} requirement(s)`
      );

      if (count === 0) {
        await expect(page.locator(".empty-state")).toHaveText(
          `No ${status} requirements were found.`
        );
      } else {
        await expect(
          page.locator('article[id^="requirement-"]')
        ).toHaveCount(count);
      }

      await page.getByRole("button", {
        name: "Show all requirements",
      }).click();
    }

    await page.getByRole("tab", {
      name: "Requirements",
    }).click();

    const evidenceLink = page.getByRole("button", {
      name: "View this verified evidence in the original client text",
    });

    await expect(evidenceLink.first()).toBeVisible();
    await evidenceLink.first().click();

    await expect(
      page.locator("#original-client-text")
    ).toBeInViewport();

    await expect(
      page.locator("#original-client-text mark[class*='ring-2']")
    ).toBeVisible();
  });

  test("switches to Dark Mode and preserves preference after refresh", async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("truebrief-theme")) {
        localStorage.setItem("truebrief-theme", "light");
      }
    });

    await page.goto("/");

    const darkButton = page.getByRole("button", {
      name: "Switch to dark mode",
    });

    await expect(darkButton).toBeEnabled();
    await darkButton.click();

    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "dark"
    );

    await expect(
      page.getByRole("button", { name: "Switch to light mode" })
    ).toBeVisible();

    await page.reload();

    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "dark"
    );

    await expect(
      page.getByRole("button", { name: "Switch to light mode" })
    ).toBeVisible();
  });

  test("enforces the 3000-character request limit", async ({ page }) => {
    await page.goto("/");

    const input = page.getByRole("textbox", {
      name: "Client request text",
    });

    await input.fill("A".repeat(3100));

    await expect(input).toHaveValue("A".repeat(3000));

    // The UI renders the numeric counter without a trailing "characters" label.
    await expect(
      page.getByText(/3,000\s*\/\s*3,000/)
    ).toBeVisible();
  });

  test("submits, accepts and rejects client replies", async ({ page }) => {
    await analyzeTestBrief(page);
    await openClientReplyTracking(page);

    const replyInput = page.locator("#client-reply");

    // Submit an unlinked reply; it must remain pending.
    await replyInput.fill("The project budget is INR 65000.");

    await page.getByRole("button", {
      name: "Process client reply",
    }).click();

    await expect(
      page.getByText("Reply saved as pending confirmation.")
    ).toBeVisible({ timeout: 30000 });

    // Confirm the requirement field and accept the reply.
    await page.getByLabel(
      "Requirement field (required to accept)"
    ).selectOption("budget");

    await page.getByRole("button", {
      name: "Accept reply",
    }).click();

    await expect(
      page.getByText("Reply accepted. Analysis updated.")
    ).toBeVisible({ timeout: 30000 });

    await expect(
      page.getByText("accepted", { exact: true })
    ).toBeVisible();

    // Submit another unlinked reply and reject it.
    await replyInput.fill("The preferred launch date is 15 July 2027.");

    await page.getByRole("button", {
      name: "Process client reply",
    }).click();

    await expect(
      page.getByText("Reply saved as pending confirmation.")
    ).toBeVisible({ timeout: 30000 });

    await page.getByRole("button", {
      name: "Reject reply",
    }).click();

    await expect(
      page.getByText("Reply rejected. Existing requirements unchanged.")
    ).toBeVisible({ timeout: 30000 });

    await expect(
      page.getByText("rejected", { exact: true })
    ).toBeVisible();
  });

  test("keeps linked clarification replies pending until explicitly accepted", async ({ page }) => {
    await analyzeTestBrief(page);
    await openClientReplyTracking(page);

    const questionSelect = page.locator("#reply-question");
    const budgetOption = questionSelect.locator("option").filter({
      hasText: /budget/i,
    }).first();
    const questionId = await budgetOption.getAttribute("value");

    expect(questionId).toBeTruthy();
    await questionSelect.selectOption(questionId);

    await page.locator("#client-reply").fill(
      "The project budget is INR 65000."
    );
    await page.getByRole("button", {
      name: "Process client reply",
    }).click();

    await expect(
      page.getByText("Reply saved as pending confirmation.")
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByText("pending confirmation", { exact: true })
    ).toBeVisible();

    const requirementField = page.getByLabel(
      "Requirement field (required to accept)"
    );
    await expect(requirementField).toBeDisabled();
    await expect(requirementField).toHaveValue("budget");

    // A pending reply must not create requirement change history.
    await expect(
      page.getByText("Requirement Change History")
    ).toHaveCount(0);

    await page.getByRole("button", {
      name: "Accept reply",
    }).click();

    await expect(
      page.getByText("Reply accepted. Analysis updated.")
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByText("accepted", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText("Requirement Change History")
    ).toBeVisible();
  });

});