import { test, expect } from "@playwright/test";

const REQUEST = [
  "Please build a website for Sunrise Yoga Studio.",
  "Required pages are Home, Classes, About Us, and Contact.",
  "The budget is INR 60000.",
  "The target launch date is 30 June 2027.",
  "The owner will provide the logo and photos.",
].join(" ");

test.describe("TrueBrief full journey", () => {
  test("upload, analyse, reply, accept and export in every format", async ({ page }) => {
    await page.goto("/");

    // 1. Upload a .txt file: its text goes into the request box, not analysed yet.
    await page.locator('input[type="file"]').setInputFiles({
      name: "client-email.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(REQUEST, "utf8"),
    });
    await expect(page.getByText(/Text added from client-email\.txt/)).toBeVisible({ timeout: 30000 });
    const input = page.getByRole("textbox", { name: "Client request text" });
    await expect(input).toHaveValue(REQUEST);

    // AI is not configured in this test server, so the switch is disabled.
    await expect(page.getByRole("checkbox", { name: /AI assist/ })).toBeDisabled();

    // 2. Analyse.
    await page.getByRole("button", { name: /Analyze Request/i }).click();
    await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });

    // 3. Add a client reply and accept it.
    await page.getByRole("button", { name: "Send brief", exact: true }).click();
    await page.locator("#client-reply").fill("The project budget is INR 75000.");
    await page.getByRole("button", { name: "Process client reply" }).click();
    await expect(page.getByText("Reply saved as pending confirmation.")).toBeVisible({ timeout: 30000 });
    await page.getByLabel("Requirement field (required to accept)").selectOption("budget");
    await page.getByRole("button", { name: "Accept reply" }).click();
    await expect(page.getByText("Reply accepted. Analysis updated.")).toBeVisible({ timeout: 30000 });

    // 4. Export in each format and check a real file downloads.
    await page.getByRole("button", { name: "Analyze", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible();

    const expected = [
      { item: /PDF document/, ext: "pdf", magic: "%PDF" },
      { item: /Word document/, ext: "docx", magic: "PK" },
      { item: /Markdown file/, ext: "md", magic: "#" },
    ];
    for (const { item, ext, magic } of expected) {
      await page.getByRole("button", { name: "Export" }).click();
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 30000 }),
        page.getByRole("menuitem", { name: item }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(new RegExp(`^truebrief-.+-\\d{4}-\\d{2}-\\d{2}\\.${ext}$`));
      const stream = await download.createReadStream();
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const bytes = Buffer.concat(chunks);
      expect(bytes.length).toBeGreaterThan(100);
      expect(bytes.subarray(0, magic.length).toString("latin1")).toBe(magic);
      if (ext === "md") {
        expect(bytes.toString("utf8")).toContain("75000");
      }
    }
  });

  test("rejects an unsupported upload with a clear message", async ({ page }) => {
    await page.goto("/");
    // Wait until the page is interactive before attaching a file.
    await expect(page.getByRole("textbox", { name: "Client request text" })).toBeEditable();
    await page.waitForLoadState("networkidle");
    await page.locator('input[type="file"]').setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    });
    await expect(page.getByRole("alert").filter({ hasText: "Unsupported file" })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole("textbox", { name: "Client request text" })).toHaveValue("");
  });

  test("a damaged saved brief does not break the page", async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("tb-seeded")) {
        sessionStorage.setItem("tb-seeded", "1");
        localStorage.setItem(
          "truebrief.activeBrief.v1",
          JSON.stringify({ requestText: "Hello", briefState: { currentAnalysis: { broken: true } } })
        );
      }
    });
    await page.goto("/");
    await expect(page.getByRole("textbox", { name: "Client request text" })).toHaveValue("Hello");
    await expect(page.getByRole("button", { name: "Export" })).toHaveCount(0);
  });

  test("works on a phone-width screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("textbox", { name: "Client request text" }).fill(REQUEST);
    await page.getByRole("button", { name: /Analyze Request/i }).click();
    await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toBeVisible({ timeout: 60000 });
    await expect(page.getByRole("button", { name: "Export" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
