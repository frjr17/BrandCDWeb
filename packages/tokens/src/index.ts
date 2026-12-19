export type BrandTokens = {
  bg: string; s1: string; s2: string; line: string;
  ink: string; muted: string; accent: string; on: string; soft: string;
  ok: string; danger: string; warn: string;
  display: string; displayWeight: string; body: string;
  r: string; rs: string; look: string;
};

/** What a brand kit provides. Everything else is derived and contrast-checked. */
export type BrandKitInput = {
  id: string;
  name: string;
  bg: string; ink: string; accent: string;
  muted?: string;
  displayFont: string; displayWeight?: string; bodyFont: string;
  radius: number; // px, used for cards; small radius is derived
  s1?: string; s2?: string; line?: string;
};

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}
function lin(v: number) { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }
export function luminance(hex: string) { const [r, g, b] = hexToRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
export function alpha(hex: string, a: number) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

/** Nudge `fg` toward black or white until it reaches `min` contrast on `bg`. */
export function ensureContrast(fg: string, bg: string, min = 4.5): { color: string; adjusted: boolean } {
  if (contrast(fg, bg) >= min) return { color: fg, adjusted: false };
  const target = luminance(bg) < 0.5 ? "#FFFFFF" : "#000000";
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const c = mix(fg, target, t);
    if (contrast(c, bg) >= min) return { color: c, adjusted: true };
  }
  return { color: target, adjusted: true };
}

export type DerivedTheme = { tokens: BrandTokens; warnings: string[] };

/** Brand kit -> tokens. Guarantees 4.5:1 for ink, muted, accent-as-text and on-accent. */
export function deriveTheme(kit: BrandKitInput): DerivedTheme {
  const warnings: string[] = [];
  const dark = luminance(kit.bg) < 0.5;
  const toward = dark ? "#FFFFFF" : "#000000";
  const fix = (label: string, fg: string, bg: string) => {
    const r = ensureContrast(fg, bg);
    if (r.adjusted) warnings.push(`${label} ${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}:1; adjusted to ${r.color}`);
    return r.color;
  };
  const bg = kit.bg;
  const s1 = kit.s1 ?? mix(bg, toward, 0.06);
  const s2 = kit.s2 ?? mix(bg, toward, 0.12);
  const ink = fix("ink", kit.ink, s2);
  const muted = fix("muted", kit.muted ?? mix(ink, bg, 0.35), s2);
  const accent = fix("accent", kit.accent, s2);
  const onRaw = contrast(bg, accent) >= contrast("#FFFFFF", accent) ? bg : "#FFFFFF";
  const on = fix("on-accent", onRaw, accent);
  const ok = fix("ok", dark ? "#7FD1A8" : "#1B7A4B", s2);
  const danger = fix("danger", dark ? "#F2B8A8" : "#B3321B", s2);
  const warn = fix("warn", dark ? "#F0C56A" : "#8A5A00", s2);
  const tokens: BrandTokens = {
    bg, s1, s2,
    line: kit.line ?? alpha(ink, dark ? 0.18 : 0.16),
    ink, muted, accent, on, soft: alpha(accent, 0.12),
    ok, danger, warn,
    display: kit.displayFont, displayWeight: kit.displayWeight ?? "400", body: kit.bodyFont,
    r: `${kit.radius}px`, rs: `${Math.round(kit.radius * 0.67)}px`,
    look: kit.name,
  };
  return { tokens, warnings };
}

export const BRANDCD_KIT: BrandKitInput = {
  id: "brandcd", name: "Off", bg: "#0B0B0C", ink: "#F4F2EE", accent: "#FF6A3D", muted: "#A6A39D",
  s1: "#141416", s2: "#1C1C1F", line: "#2C2C30",
  displayFont: "'Instrument Serif', Georgia, serif", displayWeight: "400",
  bodyFont: "'Inter Tight Variable', 'Inter Tight', Inter, system-ui, sans-serif", radius: 12,
};
export const LEGALITY_KIT: BrandKitInput = {
  id: "legality", name: "Legality Panamá", bg: "#0A202A", ink: "#FFFFFF", accent: "#E29F25", muted: "#C4C4C4",
  s1: "#151F25", s2: "#1D2B33", line: "rgba(255,255,255,0.18)",
  displayFont: "'Cormorant Garamond', Georgia, serif", displayWeight: "500",
  bodyFont: "'Montserrat Variable', Montserrat, Arial, sans-serif", radius: 0,
};

export const THEMES: Record<string, BrandKitInput> = { brandcd: BRANDCD_KIT, legality: LEGALITY_KIT };

/** CSS custom properties for a theme (names match globals.css). */
export function toCssVars(t: BrandTokens): Record<string, string> {
  return {
    "--bd-bg": t.bg, "--bd-s1": t.s1, "--bd-s2": t.s2, "--bd-line": t.line,
    "--bd-ink": t.ink, "--bd-muted": t.muted, "--bd-accent": t.accent, "--bd-on": t.on, "--bd-soft": t.soft,
    "--bd-ok": t.ok, "--bd-danger": t.danger, "--bd-warn": t.warn,
    "--bd-display": t.display, "--bd-display-w": t.displayWeight, "--bd-body": t.body,
    "--bd-r": t.r, "--bd-rs": t.rs,
  };
}
