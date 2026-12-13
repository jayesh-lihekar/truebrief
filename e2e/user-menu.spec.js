import { test, expect } from "@playwright/test";

for (const width of [1280, 375]) {
  test(`syncVerse menu opens in front of the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: /syncVerse/ }).click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.waitForTimeout(400); // let the opening animation finish
    const box = await menu.boundingBox();
    const points = [
      [box.x + box.width / 2, box.y + 12],
      [box.x + box.width / 2, box.y + box.height - 12],
    ];
    for (const [x, y] of points) {
      const onTop = await page.evaluate(
        ([px, py]) => document.elementFromPoint(px, py)?.closest('[role="menu"]') !== null,
        [x, y]
      );
      expect(onTop).toBe(true);
    }
  });
}
