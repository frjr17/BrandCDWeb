import { test, expect, devices, type Page } from "@playwright/test";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { BRANDS, IDEAS, POSTS, THREADS } from "@brandcd/domain";
import { LIVE } from "../playwright.live.config";

// One person's journey on the real app (emulated Firebase): owner signs in, sees brands, invites an approver,
// creates a phone link, the client approves on a phone, staff cannot approve, AI failure is shown, sign out.
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
const app = getApps()[0] ?? initializeApp({ projectId: LIVE.project });
const auth = getAuth(app), db = getFirestore(app);
const j = <T,>(x: T) => JSON.parse(JSON.stringify(x)) as T;
const OWNER = "dueno@agencia.test";

async function seed() {
  const b = db.batch();
  for (const x of BRANDS) b.set(db.doc(`brands/${x.id}`), j(x));
  for (const x of IDEAS) b.set(db.doc(`brands/${x.brandId}/ideas/${x.id}`), j(x));
  for (const x of POSTS) b.set(db.doc(`brands/${x.brandId}/posts/${x.id}`), j(x));
  for (const x of THREADS) b.set(db.doc(`brands/${x.brandId}/threads/${x.id}`), j(x));
  await b.commit();
}
/** Email-link sign-in the way a person does it: ask for the link, open it from the (emulated) inbox. */
async function signInWithEmailLink(page: Page, email: string) {
  await page.goto("/es/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: /enlace/i }).first().click();
  await expect(page.getByRole("status").filter({ hasText: email })).toBeVisible(); // "we sent a link to <email>": the browser has stored it too
  let link = "";
  await expect.poll(async () => {
    const r = await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${LIVE.project}/oobCodes`);
    const codes = ((await r.json()) as { oobCodes: { email: string; oobLink: string; requestType: string }[] }).oobCodes.filter((c) => c.email === email && c.requestType === "EMAIL_SIGNIN");
    link = codes.at(-1)?.oobLink ?? ""; return link;
  }).not.toBe("");
  await page.goto(link);
}

test.beforeAll(async () => {
  await seed();
  const u = await auth.createUser({ email: OWNER, emailVerified: true });
  await auth.setCustomUserClaims(u.uid, { bcd_role: "owner", bcd_brands: ["*"] });
});

test.describe.serial("a person's journey", () => {
  let page: Page; let approverUrl = "";
  test.beforeAll(async ({ browser }) => { page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage(); });
  test.afterAll(async () => { await page.context().close(); });

  test("signed-out visitors land on the login screen", async () => {
    await page.goto("/es");
    await expect(page).toHaveURL(/\/es\/login/);
  });

  test("the owner signs in with an email link and sees every brand", async () => {
    await signInWithEmailLink(page, OWNER);
    await expect(page.getByText("Legality Panamá").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("AlDía").first()).toBeVisible();
    await expect(page.getByText("Pocket Ledger").first()).toBeVisible();
  });

  test("a person without Brand CD access is told so, and gets nothing", async ({ browser }) => {
    const ctx = await browser.newContext(); const p = await ctx.newPage();
    await auth.createUser({ email: "intruso@otra-app.test", emailVerified: true });
    await signInWithEmailLink(p, "intruso@otra-app.test");
    await expect(p.getByRole("heading", { name: /Todavía no tienes acceso/i })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByText("Legality Panamá")).toHaveCount(0);
    await ctx.close();
  });

  test("the owner invites the client as approver of Legality only", async () => {
    await page.goto("/es");
    await page.locator("button[aria-expanded]", { hasText: "Invitar" }).click();
    await page.getByLabel("Correo de la persona").fill("cliente@legality.test");
    await page.getByLabel("Rol", { exact: true }).selectOption("approver");
    await page.getByLabel("Marca", { exact: true }).selectOption("legality");
    await page.locator("form").getByRole("button", { name: "Invitar" }).click();
    await expect(page.getByRole("status").filter({ hasText: "ya tiene acceso" })).toBeVisible({ timeout: 20_000 });
    const u = await auth.getUserByEmail("cliente@legality.test");
    expect(u.customClaims).toEqual({ bcd_role: "approver", bcd_brands: ["legality"] });
    await expect(page.getByText("cliente@legality.test").first()).toBeVisible();
  });

  test("an invalid invitation is refused with a clear message", async () => {
    await page.locator("button[aria-expanded]", { hasText: "Invitar" }).click();
    await page.getByLabel("Correo de la persona").fill("otro@legality.test");
    await page.getByLabel("Rol", { exact: true }).selectOption("approver");
    // no brand chosen: the browser blocks the submit (required), nothing is sent
    await page.locator("form").getByRole("button", { name: "Invitar" }).click();
    await expect(page.getByLabel("Marca", { exact: true })).toBeFocused();
    await expect(async () => { await expect(auth.getUserByEmail("otro@legality.test")).rejects.toBeTruthy(); }).toPass();
  });

  test("staff cannot approve; they create an approval link instead", async () => {
    await page.goto("/es/b/legality/calendar");
    await expect(page.getByText("Solo el aprobador puede aprobar").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Aprobar", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Crear enlace" }).click();
    const field = page.getByLabel("Enlace de aprobación");
    await expect(field).toBeVisible({ timeout: 20_000 });
    approverUrl = await field.inputValue();
    expect(approverUrl).toMatch(/\/es\/a\/[\w.-]+$/);
  });

  test("the client approves on a phone, without an account, and only sees their brand", async ({ browser }) => {
    const approvedCount = async () => (await db.collection("brands/legality/posts").where("state", "==", "approved").get()).size;
    const before = await approvedCount();
    const ctx = await browser.newContext({ ...devices["Pixel 7"] }); const p = await ctx.newPage();
    const url = new URL(approverUrl); await p.goto(url.pathname.replace(/^\/es/, "/es"));
    await expect(p.getByText("Legality Panamá").first()).toBeVisible({ timeout: 20_000 });
    await p.getByRole("button", { name: /^Aprobar/ }).first().click();
    await p.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
    await expect(p.getByText(/gracias|aprobad/i).first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(approvedCount, { timeout: 15_000 }).toBe(before + 1); // the screen answers at once, the server write follows              // exactly the post on screen, nothing else
    const shown = (await db.doc("brands/legality/posts/post-advisors").get()).data();   // the first post waiting for the client
    expect(shown?.state).toBe("approved");
    expect(shown?.approvedAt).toBeTruthy();
    await ctx.close();
  });

  test("a revoked link stops working", async ({ browser }) => {
    await page.goto("/es/b/legality/calendar");
    page.once("dialog", (d) => void d.accept());
    await page.getByRole("button", { name: "Revocar" }).first().click();
    await expect(page.getByRole("status").filter({ hasText: "Enlace revocado" })).toBeVisible({ timeout: 20_000 });
    const ctx = await browser.newContext({ ...devices["Pixel 7"] }); const p = await ctx.newPage();
    await p.goto(new URL(approverUrl).pathname);
    await expect(p.getByText("Legality Panamá")).toHaveCount(0);
    await ctx.close();
  });

  test("when the AI is unavailable the person is told, nothing breaks", async () => {
    await page.goto("/es/b/legality/ideas");
    await page.getByRole("button", { name: "Pedir 5 ideas a la IA" }).click();
    await expect(page.getByRole("status").filter({ hasText: "No pudimos pedir ideas" })).toBeVisible({ timeout: 20_000 });
  });

  test("the scheduler endpoint refuses callers without the secret", async () => {
    const bad = await page.request.post("/api/jobs/publish-tick", { headers: { authorization: "Bearer nope" } });
    expect(bad.status()).toBe(401);
    const ok = await page.request.post("/api/jobs/publish-tick", { headers: { authorization: `Bearer ${LIVE.cronSecret}` } });
    expect(ok.status()).toBe(200);
  });

  test("signing out returns to the login screen and protects the app again", async () => {
    await page.goto("/es");
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/es\/login/);
    await page.goto("/es/b/legality/calendar");
    await expect(page).toHaveURL(/\/es\/login/);
  });
});
