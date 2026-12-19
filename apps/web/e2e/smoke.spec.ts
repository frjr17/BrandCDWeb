import { test, expect } from "@playwright/test";
import { desktopPaths, locales, BRANDS, BRAND_ROUTES } from "./routes";

for (const locale of locales) {
  test.describe(`smoke ${locale}`, () => {
    for (const path of desktopPaths(locale)) {
      test(`renders ${path}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("h1").first()).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        expect(errors, errors.join("\n")).toEqual([]);
      });
    }
  });
}
test("every brand opens every brand screen without crashing", async ({ page }) => {
  for (const b of BRANDS) for (const r of BRAND_ROUTES) {
    const res = await page.goto(`/es/b/${b}/${r}`);
    expect(res?.status(), `${b}/${r}`).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  }
});
test("all internal links in the app resolve (no 404)", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of desktopPaths("es")) {
    await page.goto(path);
    const hrefs = await page.$$eval("a[href^='/']", (as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
    hrefs.forEach((h) => seen.add(h.split("#")[0]!));
  }
  const bad: string[] = [];
  for (const h of seen) { if (/^\/(brand|icons)\//.test(h)) continue; const r = await request.get(h); if (r.status() >= 400) bad.push(`${h} -> ${r.status()}`); }
  expect(bad).toEqual([]);
});
