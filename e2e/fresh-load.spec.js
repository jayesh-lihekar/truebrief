import { test, expect } from "@playwright/test";

async function expectNoResultControls(page) {
  await expect(page.getByRole("textbox", { name: "Client request text" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Brief" })).toHaveCount(0);
  await expect(page.getByText("Complete", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Project Brief", exact: true })).toHaveCount(0);
}

test("fresh load with empty storage shows no Save Brief or Complete", async ({ page }) => {
  await page.goto("/");
  await expectNoResultControls(page);
});

for (const [name, raw] of [
  ["invalid JSON", "{not json"],
  ["wrong shape", JSON.stringify({ requestText: 42, briefState: "oops" })],
]) {
  test(`corrupted storage (${name}) does not crash and shows an empty workspace`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((value) => {
      localStorage.setItem("truebrief.activeBrief.v1", value);
    }, raw);
    await page.goto("/");
    await expectNoResultControls(page);
    expect(errors).toEqual([]);
  });
}
