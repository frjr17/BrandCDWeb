import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Link } from "@/i18n/navigation";

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-rs px-4 py-2 font-semibold no-underline cursor-pointer disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-accent text-on border border-transparent",
  solid: "bg-ink text-bg border border-transparent",
  outline: "bg-transparent text-ink border border-line",
  ghost: "bg-transparent text-muted border border-transparent",
} as const;
export type Variant = keyof typeof variants;
const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(" ");
export { cx };

export function Button({ variant = "outline", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...p} className={cx(base, variants[variant], className)} />;
}
export function LinkButton({ variant = "outline", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...p} className={cx(base, variants[variant], className)} />;
}
export function Card({ className, children, as: Tag = "div", ...p }: { className?: string; children: ReactNode; as?: "div" | "section" | "article" } & Omit<ComponentProps<"div">, "children">) {
  return <Tag {...p} className={cx("rounded-r border border-line bg-s1 p-4", className)}>{children}</Tag>;
}
export function Chip({ active, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button type="button" aria-pressed={active} {...p} className={cx("inline-flex min-h-11 items-center rounded-full px-4 text-xs", active ? "bg-ink font-semibold text-bg" : "border border-line text-muted", className)}>{children}</button>;
}
export function Pill({ children, tone = "line", className }: { children: ReactNode; tone?: "line" | "accent" | "ink" | "ok" | "danger" | "warn"; className?: string }) {
  const t = { line: "border border-line text-ink", accent: "bg-accent text-on font-bold", ink: "bg-ink text-bg font-bold", ok: "border border-ok text-ok", danger: "border border-danger text-danger", warn: "border border-warn text-warn" }[tone];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs", t, className)}>{children}</span>;
}
export const Kicker = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cx("text-xs uppercase tracking-[0.12em] text-muted", className)}>{children}</span>
);
export const Label = ({ children, ...p }: ComponentProps<"label">) => <label {...p} className={cx("text-xs text-muted", p.className)}>{children}</label>;
const field = "w-full rounded-rs border border-line bg-bg px-3.5 py-3 font-[inherit] text-ink min-h-11";
export const Input = (p: ComponentProps<"input">) => <input {...p} className={cx(field, p.className)} />;
export const Textarea = (p: ComponentProps<"textarea">) => <textarea {...p} className={cx(field, p.className)} />;
export function PageHeader({ kicker, title, children }: { kicker: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1.5">
        <Kicker>{kicker}</Kicker>
        <h1 className="font-display m-0 font-[family-name:var(--bd-display)] text-[44px] leading-[1.05]">{title}</h1>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2.5">{children}</div> : null}
    </header>
  );
}
