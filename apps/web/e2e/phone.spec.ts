import { test, expect } from "@playwright/test";

test("approval link: approver sees only the approval screen and can approve", async ({ page }) => {
  await page.goto("/es/a/demo-token");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Aprobar" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Aprobar" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText(/gracias/i).first()).toBeVisible();
});
test("record page works without a camera (graceful fallback)", async ({ page }) => {
  await page.goto("/es/r/demo");
  await expect(page.getByText(/TELEPROMPTER/i).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
test("phone Today: shows what needs you and a labelled tab bar without sideways scroll", async ({ page }) => {
  await page.goto("/es/today");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/te necesita/);
  const tabs = page.getByRole("navigation", { name: "Secciones principales" });
  await expect(tabs.getByRole("link", { name: "Aprobaciones" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
