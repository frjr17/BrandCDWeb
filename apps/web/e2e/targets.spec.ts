import { test, expect } from "@playwright/test";
import { desktopPaths } from "./routes";

// Rule: interactive elements are at least 44x44 CSS px (links inside running text are exempt).
for (const path of desktopPaths("es")) {
  test(`touch targets ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    const small = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>("button, a[href], input:not([type=hidden]):not([type=range]), select, textarea, [role=switch], [role=tab]").forEach((el) => {
        const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return;
        if (getComputedStyle(el).position === "absolute" && el.className.includes("sr-only")) return;
        const inline = el.tagName === "A" && getComputedStyle(el).display === "inline";
        if (inline) return;
        if (r.height < 43.5 || r.width < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      });
      return out;
    });
    expect(small).toEqual([]);
  });
}
