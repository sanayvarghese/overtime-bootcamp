import * as React from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Ambient background — Daylight Gallery from overtime-landing-page    */
/* ------------------------------------------------------------------ */

export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#ffffff_0%,#f7f5fc_100%)]" />
      <div className="gallery-paper absolute inset-0" />
      <div className="gallery-glow absolute inset-0" />
      {/* Architectural registration marks */}
      <span className="absolute left-[7%] top-[36%] h-2.5 w-2.5 rotate-[9deg] border border-[#9666d8]/30" />
      <span className="absolute right-[8%] top-[74%] h-3.5 w-3.5 -rotate-[13deg] border border-[#9666d8]/30" />
      <span className="font-editorial pointer-events-none absolute -left-[1.2vw] bottom-[10%] text-[clamp(5.5rem,15vw,19rem)] font-bold leading-[0.88] tracking-[-0.07em] text-[#472963]/[0.025]">
        OVERTIME
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Iridescent pieces                                                   */
/* ------------------------------------------------------------------ */

export function ChromeOrb({
  size = 96,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("chrome-orb", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function GradientRibbon({ className }: { className?: string }) {
  return <div aria-hidden className={cn("ribbon h-[2px] w-full", className)} />;
}

const tileTones = {
  violet: "",
  magenta: "icon-tile--magenta",
  sunset: "icon-tile--sunset",
  holo: "icon-tile--holo",
  royal: "icon-tile--royal",
} as const;

export function IconTile({
  children,
  tone = "violet",
  size = "md",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof tileTones;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  return (
    <span className={cn("icon-tile", dims, tileTones[tone], className)}>
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn("progress-track", className)}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-editorial text-2xl font-bold tracking-[-0.03em] text-[#16141f] sm:text-[1.75rem]">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="max-w-2xl text-[13px] leading-relaxed text-[#5a566b]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function InstrumentPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-[rgba(42,30,70,0.14)] bg-[rgba(42,30,70,0.12)] shadow-[var(--shadow-ambient)] backdrop-blur-xl",
        className
      )}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-4">{children}</div>
    </div>
  );
}

export function StatCell({
  icon,
  tone = "violet",
  label,
  value,
  sub,
  progress,
  progressMax,
}: {
  icon: React.ReactNode;
  tone?: keyof typeof tileTones;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  progress?: number;
  progressMax?: number;
}) {
  return (
    <div className="bg-white/90 p-4 transition-colors hover:bg-white sm:p-5">
      <div className="flex items-start gap-3">
        <IconTile tone={tone} size="sm">
          {icon}
        </IconTile>
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#5a566b]">
            {label}
          </p>
          <p className="font-numeral mt-0.5 text-lg font-semibold leading-tight tracking-[-0.04em] text-[#16141f] sm:text-xl">
            {value}
          </p>
          {sub && (
            <p className="mt-1 text-[11px] leading-snug text-[#5a566b]">
              {sub}
            </p>
          )}
        </div>
      </div>
      {typeof progress === "number" && (
        <ProgressBar
          value={progress}
          max={progressMax}
          className="mt-3"
        />
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
      <IconTile tone="violet" size="lg">
        {icon}
      </IconTile>
      <div className="space-y-1">
        <p className="font-editorial text-base font-bold text-[#16141f]">
          {title}
        </p>
        {description && (
          <p className="mx-auto max-w-sm text-[13px] text-[#5a566b]">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
