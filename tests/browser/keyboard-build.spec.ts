/** Build, edit and undo a scene with the keyboard alone, starting from an empty bench. */

import { expect, type Page, test } from "@playwright/test";

/** Press Tab until the focused element has the given accessible text. */
async function tabTo(page: Page, name: string): Promise<void> {
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "",
    );
    if (focused.trim() === name) {
      return;
    }
  }
  throw new Error(`Tab never reached "${name}"`);
}

test("adds components from the carousel, moves them and edits them", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?ea&homeScreen=false&initialScreen=2");
  await expect(page.getByRole("button", { name: "Add Beam", exact: true })).toBeVisible();

  await tabTo(page, "Add Beam");
  await page.keyboard.press("Enter");
  const beam = page.getByText("Move Beam", { exact: true });
  await expect(beam).toBeFocused();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("ArrowLeft");
  }

  // The handles say which element they belong to and what they do.
  await expect(page.getByText("Beam: first end", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Beam: second end", { exact: true })).toHaveCount(1);

  // The ideal lens is on a later page of the carousel.
  const lensButton = page.getByRole("button", { name: "Add Ideal Lens" });
  for (let i = 0; i < 6 && !(await lensButton.evaluate((el) => (el as HTMLElement).tabIndex >= 0)); i++) {
    await page.getByRole("button", { name: "Next components" }).press("Enter");
  }
  await expect(page.getByRole("button", { name: "Previous components" })).toHaveCount(1);
  await lensButton.press("Enter");
  const lens = page.getByText("Move Ideal Lens", { exact: true });
  await expect(lens).toBeFocused();

  // Sweep the focal length through zero.
  const focalLength = page.getByRole("slider", { name: "Focal Length (m)" });
  await focalLength.focus();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("ArrowLeft");
  }
  expect(Number.parseFloat((await focalLength.getAttribute("aria-valuetext")) ?? "")).not.toBe(0);

  await lens.focus();
  await page.keyboard.press("Delete");
  await expect(lens).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(lens).toHaveCount(1);
  expect(errors).toEqual([]);
});
