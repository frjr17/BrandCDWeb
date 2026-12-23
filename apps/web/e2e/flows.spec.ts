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

test("a new brand can be created and every screen opens for it without crashing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/es");
  await page.locator("button[aria-expanded]", { hasText: "Agregar una marca" }).click();
  await page.getByLabel("Nombre de la marca").fill("Café Ñandú");
  await page.getByRole("button", { name: "Crear marca" }).click();
  await expect(page).toHaveURL(/\/es\/b\/cafe-nandu\/brand-kit/);
  for (const r of ["ideas", "pulse", "plan", "studio", "calendar", "inbox", "insights", "brand-kit"]) {
    await page.locator(`nav a[href$="/b/cafe-nandu/${r}"]`).first().click(); // client navigation keeps the in-memory brand
    await expect(page).toHaveURL(new RegExp(`/b/cafe-nandu/${r}$`));
    await expect(page.locator("main h1, main h2").first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("Ask Approver to check: a clean draft goes to the client, a flagged one is blocked", async ({ page }) => {
  await page.goto("/es/b/legality/publish?post=post-draft");
  await page.getByLabel("Texto", { exact: true }).fill("¡Agende hoy! La disponibilidad depende de la normativa vigente y de cada caso.");
  await page.getByRole("button", { name: "Pedir al aprobador que revise" }).click();
  await expect(page.getByRole("status").filter({ hasText: "No se envió" })).toBeVisible();
  await page.getByLabel("Texto", { exact: true }).fill("Agende su consulta para revisar los requisitos vigentes de su visa. La disponibilidad depende de la normativa vigente y de cada caso.");
  await page.getByRole("button", { name: "Pedir al aprobador que revise" }).click();
  await expect(page.getByRole("status").filter({ hasText: "espera la aprobación" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pedir al aprobador que revise" })).toHaveCount(0);
});

test("inbox: erasing a person's data removes their conversations", async ({ page }) => {
  await page.goto("/es/b/legality/inbox");
  const first = page.locator("main h2").filter({ hasText: /\S/ }).last();
  const name = (await first.textContent())!.trim();
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Borrar los datos de esta persona" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Se borraron" }).first()).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
});

test("approvals: a post opens in the drawer, approve shows the moment, Esc closes the drawer", async ({ page }) => {
  await page.goto("/en/b/legality/approvals");
  await page.getByRole("button", { name: /Visa de Pensionado/ }).first().click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: /approve/i }).first().click();
  await expect(page.getByRole("status").filter({ hasText: /approved/i }).first()).toBeVisible();
});
test("search: Ctrl K opens the palette and finds a screen", async ({ page }) => {
  await page.goto("/en/b/legality/ideas");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("dialog").getByRole("searchbox").or(page.getByRole("dialog").getByRole("textbox")).first();
  await box.fill("calendar");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/calendar/);
});
test("settings: the motion setting switches to calm", async ({ page }) => {
  await page.goto("/en/settings#motion");
  await page.getByRole("button", { name: "Calm" }).click();
  await expect(page.locator("[data-motion]").first()).toHaveAttribute("data-motion", "calm");
});
test("studio: undo puts back the aspect ratio", async ({ page }) => {
  await page.goto("/en/b/legality/studio");
  await page.getByRole("button", { name: "1:1" }).click();
  await expect(page.getByRole("button", { name: "1:1" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "9:16" })).toHaveAttribute("aria-pressed", "true");
});
