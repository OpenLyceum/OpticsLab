/** Exercise screen-wide shortcuts through real PDOM focus and the displayed keyboard help. */
import { expect, test } from "@playwright/test";

test("tools respect input focus and the grid requirement for snapping", async ({ page }) => {
  await page.goto("/?ea&homeScreen=false&initialScreen=1");
  const grid = page.getByRole("checkbox", { name: "Grid", exact: true });
  const snap = page.getByRole("checkbox", { name: "Snap to Grid" });
  await grid.focus();
  await page.keyboard.press("g");
  await expect(grid).not.toBeChecked();

  await page.getByRole("button", { name: "Info" }).focus();
  const initialSnap = await snap.isChecked();
  await page.keyboard.press("s");
  await expect(snap).toBeChecked({ checked: initialSnap });
  await page.keyboard.press("Shift+g");
  await expect(grid).toBeChecked();
  await page.keyboard.press("s");
  await expect(snap).toBeChecked({ checked: !initialSnap });

  await page.getByRole("button", { name: "Keyboard Shortcuts" }).press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Slider Controls" })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Change Choice" })).toHaveCount(0);
});

test("Presets names edit sliders and supports deselect, delete, undo and redo", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?ea&homeScreen=false&initialScreen=3");
  await page.getByRole("button", { name: "Choose a Preset Empty Lab" }).press("Enter");
  await page.getByRole("option", { name: "Convex Lens Focus" }).dispatchEvent("click");
  const bodies = page.getByText("Move element", { exact: true });
  await bodies.first().focus();
  const heading = page.getByRole("heading", { name: "Element Properties" });
  await expect(heading).toBeVisible();
  for (const name of ["Brightness", "Angle (°)", "Height (m)", "Wavelength (nm)"]) {
    await expect(page.getByRole("slider", { name })).toBeVisible();
  }

  await page.keyboard.press("Escape");
  await expect(heading).toHaveCount(0);
  await bodies.last().focus();
  await page.keyboard.press("Delete");
  await expect(bodies).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(bodies).toHaveCount(2);
  await page.keyboard.press("Control+Shift+z");
  await expect(bodies).toHaveCount(1);
  await page.keyboard.press("Meta+z");
  await expect(bodies).toHaveCount(2);
  await page.keyboard.press("Meta+y");
  await expect(bodies).toHaveCount(1);

  await page.getByRole("button", { name: "Keyboard Shortcuts" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Change Choice" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Slider Controls" })).toBeVisible();
  expect(errors).toEqual([]);
});
