import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { desktopPaths, locales } from "./routes";

for (const locale of locales) for (const look of [false, true]) {
  for (const path of desktopPaths(locale)) {
    test(`axe ${path} look=${look}`, async ({ page }) => {
      await page.addInitScript((v) => window.localStorage.setItem("bd-look", v ? "1" : "0"), look);
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}
