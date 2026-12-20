import { test, expect } from "@playwright/test";

test("brand look toggle re-skins the Ideas screen (canvas Main vs BrandMode)", async ({ page }) => {
  await page.goto("/es/b/legality/ideas");
  const bg = () => page.evaluate(() => getComputedStyle(document.querySelector("[data-brand]")!).getPropertyValue("--bd-bg").trim());
  expect((await bg()).toLowerCase()).toBe("#0b0b0c");
  await page.getByRole("switch").first().click();
  expect((await bg()).toUpperCase()).toBe("#0A202A");
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("[data-brand]")!).getPropertyValue("--bd-r").trim())).toBe("0px");
});
test("language switch keeps the page", async ({ page }) => {
  await page.goto("/es/b/legality/plan");
  await page.getByRole("link", { name: "EN", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/b\/legality\/plan/);
});
test("adding an idea shows it in the inbox", async ({ page }) => {
  await page.goto("/en/b/legality/ideas");
  await page.getByLabel(/your idea/i).fill("Prueba E2E de idea");
  await page.getByRole("button", { name: /^add idea$/i }).click();
  await expect(page.getByText("Prueba E2E de idea").first()).toBeVisible();
});

test("home: the invite form opens, is labelled, and says invitations are off in demo mode", async ({ page }) => {
  await page.goto("/es");
  const btn = page.locator("button[aria-expanded]", { hasText: "Invitar" });
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await page.getByLabel("Correo de la persona").fill("cliente@legality.com");
  await page.getByLabel("Rol", { exact: true }).selectOption("approver");
  await page.getByLabel("Marca", { exact: true }).selectOption("legality");
  await page.locator("form").getByRole("button", { name: "Invitar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "modo demostración" })).toBeVisible();
});
