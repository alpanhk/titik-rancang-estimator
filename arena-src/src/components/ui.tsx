import Link from "next/link";
import type { ReactNode } from "react";
import { rupiah } from "@/lib/format";

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return <section className={`card ${padded ? "p-4" : ""} ${className}`}>{children}</section>;
}

export function SectionTitle({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        {description ? <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "ok" | "warn" | "danger" | "neutral" | "teal";
  children: ReactNode;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "neutral" | "ok" | "warn" | "danger" | "teal";
}) {
  const toneClass =
    tone === "ok"
      ? "text-[var(--color-ok)]"
      : tone === "warn"
        ? "text-[var(--color-warn)]"
        : tone === "danger"
          ? "text-[var(--color-danger)]"
          : tone === "teal"
            ? "text-[var(--color-teal)]"
            : "text-ink";
  return (
    <div className="min-w-0">
      <p className="eyebrow mb-1 truncate">{label}</p>
      <p className={`num text-[19px] font-semibold leading-tight ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-snug text-ink-soft">{hint}</p> : null}
    </div>
  );
}

export function Money({ value, tone }: { value: number | null | undefined; tone?: "warn" }) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="text-[11px] font-semibold text-[var(--color-warn)]">Perlu diperiksa</span>;
  }
  return <span className={`num ${tone === "warn" ? "text-[var(--color-warn)]" : ""}`}>{rupiah(value)}</span>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#cfc8ba] bg-[#fbfaf6] px-4 py-6 text-center">
      <p className="text-[13px] font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xl text-[12px] leading-relaxed text-ink-soft">{description}</p>
      {action ? <div className="mt-3 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function KeyValue({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-soft">{row.label}</dt>
          <dd className="mt-0.5 text-[12.5px] leading-snug text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Note({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warn" | "teal" }) {
  const styles =
    tone === "warn"
      ? "border-[#eed8ab] bg-[#fdf7e9] text-[#6b4405]"
      : tone === "teal"
        ? "border-[#c3d8d9] bg-[#f0f5f4] text-[#0d3b3f]"
        : "border-line bg-[#faf9f4] text-ink-soft";
  return <div className={`rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed ${styles}`}>{children}</div>;
}

export function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="btn">
      {children}
    </Link>
  );
}

export function StatusIcon({ tone }: { tone: "ok" | "warn" | "danger" | "neutral" | "teal" }) {
  const map = { ok: "●", warn: "▲", danger: "■", neutral: "○", teal: "◆" } as const;
  const color = {
    ok: "text-[var(--color-ok)]",
    warn: "text-[var(--color-warn)]",
    danger: "text-[var(--color-danger)]",
    neutral: "text-[#8a97a0]",
    teal: "text-[var(--color-teal)]",
  } as const;
  return (
    <span aria-hidden className={`${color[tone]} text-[9px] leading-none`}>
      {map[tone]}
    </span>
  );
}
